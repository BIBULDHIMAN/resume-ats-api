import { Router } from "express";
import {
  createJob,
  deleteJobById,
  findJobForUser,
  listJobsByUser,
  updateJobById,
} from "../store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.post("/", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const company = String(req.body?.company || "").trim() || null;
    const descriptionText = String(req.body?.descriptionText || "").trim();

    if (!title || !descriptionText) {
      return res.status(400).json({ error: "Job title and description are required." });
    }
    if (descriptionText.length < 30) {
      return res
        .status(400)
        .json({ error: "Please paste a fuller job description (at least 30 characters)." });
    }

    const job = await createJob({
      userId: req.user.id,
      title,
      company,
      descriptionText,
    });

    return res.status(201).json({ job });
  } catch (err) {
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const jobs = await listJobsByUser(req.user.id);
    return res.json({ jobs });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const job = await findJobForUser(req.params.id, req.user.id);
    if (!job) {
      return res.status(404).json({ error: "Job description not found." });
    }
    return res.json({ job });
  } catch (err) {
    return next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const existing = await findJobForUser(req.params.id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: "Job description not found." });
    }

    const title =
      req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    const company =
      req.body?.company !== undefined
        ? String(req.body.company).trim() || null
        : existing.company;
    const descriptionText =
      req.body?.descriptionText !== undefined
        ? String(req.body.descriptionText).trim()
        : existing.descriptionText;

    if (!title || !descriptionText) {
      return res.status(400).json({ error: "Job title and description cannot be empty." });
    }

    const job = await updateJobById(existing.id, { title, company, descriptionText });
    return res.json({ job });
  } catch (err) {
    return next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const existing = await findJobForUser(req.params.id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: "Job description not found." });
    }

    await deleteJobById(existing.id);
    return res.json({ message: "Job description deleted successfully." });
  } catch (err) {
    return next(err);
  }
});

export default router;
