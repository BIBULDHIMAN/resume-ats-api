import path from "path";
import { createRequire } from "module";
import mammoth from "mammoth";

const require = createRequire(import.meta.url);
// Import internal file directly to avoid pdf-parse's debug/test-file load quirk
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

const PDF_MIME = "application/pdf";
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function validateResumeFile(file) {
  if (!file) {
    const err = new Error("Please upload a resume file (.pdf or .docx).");
    err.status = 400;
    throw err;
  }

  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === ".doc") {
    const err = new Error(
      "Legacy .doc files are not supported yet. Please save your resume as .docx or .pdf and upload again."
    );
    err.status = 400;
    throw err;
  }

  const isPdf = ext === ".pdf" || file.mimetype === PDF_MIME;
  const isDocx = ext === ".docx" || file.mimetype === DOCX_MIME;

  if (!isPdf && !isDocx) {
    const err = new Error("Only .pdf and .docx files are supported.");
    err.status = 400;
    throw err;
  }

  return isPdf ? "pdf" : "docx";
}

export async function extractResumeText(file) {
  const fileType = validateResumeFile(file);
  let text = "";

  if (fileType === "pdf") {
    const data = await pdfParse(file.buffer);
    text = data.text || "";
  } else {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    text = result.value || "";
  }

  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

  if (cleaned.length < 30) {
    const err = new Error(
      "Could not extract enough readable text from this file. If it is a scanned image PDF, please upload a text-based PDF or DOCX."
    );
    err.status = 400;
    throw err;
  }

  return cleaned;
}

export function runBasicFormattingChecks(text) {
  const issues = [];
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  if (!/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)) {
    issues.push("No email address detected in resume text.");
  }
  if (!/(\+?\d[\d\s\-()]{8,}\d)/.test(text)) {
    issues.push("No phone number detected in resume text.");
  }
  if (wordCount < 150) {
    issues.push(`Resume looks very short (${wordCount} words). Consider adding more detail and measurable results.`);
  }
  if (wordCount > 1200) {
    issues.push(`Resume is quite long (${wordCount} words). Consider trimming to keep it focused and ATS-friendly.`);
  }

  const lower = text.toLowerCase();
  const expectedSections = ["experience", "education", "skill"];
  for (const section of expectedSections) {
    if (!lower.includes(section)) {
      issues.push(`Standard "${section}" section heading was not clearly detected.`);
    }
  }

  return issues;
}
