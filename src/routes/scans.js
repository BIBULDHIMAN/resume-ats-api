import { Router } from "express";
import {
  createScan,
  deleteScanById,
  findJobForUser,
  findResumeForUser,
  findScanForUser,
  listScansByUser,
} from "../store.js";
import { requireAuth } from "../middleware/auth.js";
import { runBasicFormattingChecks } from "../services/parser.js";
import { analyzeResumeWithGemini } from "../services/gemini.js";

const router = Router();
router.use(requireAuth);

router.post("/", async (req, res, next) => {
  try {
    const resumeId = String(req.body?.resumeId || "").trim();
    const jobDescriptionId = String(req.body?.jobDescriptionId || "").trim();

    if (!resumeId || !jobDescriptionId) {
      return res
        .status(400)
        .json({ error: "Please select both a resume and a job description." });
    }

    const [resume, job] = await Promise.all([
      findResumeForUser(resumeId, req.user.id),
      findJobForUser(jobDescriptionId, req.user.id),
    ]);

    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }
    if (!job) {
      return res.status(404).json({ error: "Job description not found." });
    }

    const basicFormattingIssues = runBasicFormattingChecks(resume.extractedText);

    const analysis = await analyzeResumeWithGemini({
      resumeText: resume.extractedText,
      jobDescriptionText: job.descriptionText,
      jobTitle: job.title,
      company: job.company,
      basicFormattingIssues,
    });

    const scan = await createScan({
      userId: req.user.id,
      resumeId: resume.id,
      jobDescriptionId: job.id,
      overallScore: analysis.overallScore,
      categoryScores: analysis.categoryScores,
      matchedSkills: analysis.matchedSkills,
      missingSkills: analysis.missingSkills,
      formattingIssues: analysis.formattingIssues,
      suggestions: analysis.suggestions,
      summary: analysis.summary,
    });

    return res.status(201).json({ scan });
  } catch (err) {
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const scans = await listScansByUser(req.user.id);
    return res.json({ scans });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const scan = await findScanForUser(req.params.id, req.user.id);
    if (!scan) {
      return res.status(404).json({ error: "Scan report not found." });
    }
    return res.json({ scan });
  } catch (err) {
    return next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const existing = await findScanForUser(req.params.id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: "Scan report not found." });
    }

    await deleteScanById(existing.id);
    return res.json({ message: "Scan report deleted successfully." });
  } catch (err) {
    return next(err);
  }
});

export default router;
