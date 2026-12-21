import { Router } from "express";
import { prisma } from "../db.js";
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
      prisma.resume.findFirst({
        where: { id: resumeId, userId: req.user.id },
      }),
      prisma.jobDescription.findFirst({
        where: { id: jobDescriptionId, userId: req.user.id },
      }),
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

    const scan = await prisma.scan.create({
      data: {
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
      },
      include: {
        resume: { select: { id: true, title: true, fileName: true } },
        jobDescription: { select: { id: true, title: true, company: true } },
      },
    });

    return res.status(201).json({ scan });
  } catch (err) {
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const scans = await prisma.scan.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        resume: { select: { id: true, title: true, fileName: true } },
        jobDescription: { select: { id: true, title: true, company: true } },
      },
    });

    return res.json({ scans });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const scan = await prisma.scan.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: {
        resume: { select: { id: true, title: true, fileName: true } },
        jobDescription: { select: { id: true, title: true, company: true } },
      },
    });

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
    const existing = await prisma.scan.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });

    if (!existing) {
      return res.status(404).json({ error: "Scan report not found." });
    }

    await prisma.scan.delete({ where: { id: existing.id } });
    return res.json({ message: "Scan report deleted successfully." });
  } catch (err) {
    return next(err);
  }
});

export default router;
