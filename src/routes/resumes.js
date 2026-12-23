import { Router } from "express";
import multer from "multer";
import path from "node:path";
import {
  createResume,
  deleteResumeById,
  findResumeForUser,
  listResumesByUser,
} from "../store.js";
import { requireAuth } from "../middleware/auth.js";
import { extractResumeText } from "../services/parser.js";
import {
  buildStorageKey,
  deleteUploadedFile,
  openUploadedFileStream,
  saveUploadedFile,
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
    const blobKey = buildStorageKey(req.user.id, file.originalname);

    await saveUploadedFile({
      storageKey: blobKey,
      buffer: file.buffer,
    });

    const resume = await createResume({
      userId: req.user.id,
      title,
      fileName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      blobKey,
      extractedText,
    });

    return res.status(201).json({ resume });
  } catch (err) {
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const resumes = await listResumesByUser(req.user.id);
    return res.json({ resumes });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const resume = await findResumeForUser(req.params.id, req.user.id);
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
    const resume = await findResumeForUser(req.params.id, req.user.id);
    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    const stream = await openUploadedFileStream(resume.blobKey);
    res.setHeader("Content-Type", resume.mimeType);
    const safeName = resume.fileName.replace(/[\r\n"]/g, "_");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);

    stream.on("error", next);
    stream.pipe(res);
  } catch (err) {
    return next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const resume = await findResumeForUser(req.params.id, req.user.id);
    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }

    await deleteUploadedFile(resume.blobKey);
    await deleteResumeById(resume.id);

    return res.json({ message: "Resume deleted successfully." });
  } catch (err) {
    return next(err);
  }
});

export default router;
