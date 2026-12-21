import { Router } from "express";
import multer from "multer";
import path from "path";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { extractResumeText } from "../services/parser.js";
import {
  buildBlobKey,
  deleteFromAzure,
  downloadFromAzure,
  uploadToAzure,
} from "../services/storage.js";

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

router.post("/", upload.single("file"), async (req, res, next) => {
  try {
    const file = req.file;
    const extractedText = await extractResumeText(file);

    const defaultTitle = path.basename(file.originalname, path.extname(file.originalname));
    const title = String(req.body?.title || defaultTitle).trim() || defaultTitle;
    const blobKey = buildBlobKey(req.user.id, file.originalname);

    await uploadToAzure({
      blobKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    const resume = await prisma.resume.create({
      data: {
        userId: req.user.id,
        title,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        blobKey,
        extractedText,
      },
    });

    return res.status(201).json({ resume });
  } catch (err) {
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const resumes = await prisma.resume.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
        _count: { select: { scans: true } },
      },
    });

    return res.json({ resumes });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const resume = await prisma.resume.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });

    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    return res.json({ resume });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id/download", async (req, res, next) => {
  try {
    const resume = await prisma.resume.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });

    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    const downloadResponse = await downloadFromAzure(resume.blobKey);
    res.setHeader("Content-Type", resume.mimeType);
    const safeName = resume.fileName.replace(/[\r\n"]/g, "_");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);

    downloadResponse.readableStreamBody.pipe(res);
  } catch (err) {
    return next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const resume = await prisma.resume.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });

    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    await deleteFromAzure(resume.blobKey);
    await prisma.resume.delete({ where: { id: resume.id } });

    return res.json({ message: "Resume deleted successfully." });
  } catch (err) {
    return next(err);
  }
});

export default router;
