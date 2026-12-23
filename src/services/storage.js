import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "../store.js";

export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

function resolveSafeFilePath(storageKey) {
  const resolved = path.resolve(UPLOADS_DIR, storageKey);
  if (!resolved.startsWith(`${UPLOADS_DIR}${path.sep}`)) {
    const err = new Error("Invalid file storage path.");
    err.status = 400;
    throw err;
  }
  return resolved;
}

export function buildStorageKey(userId, originalFileName) {
  const ext = path.extname(originalFileName).toLowerCase() || ".bin";
  const safeUserId = String(userId).replace(/[^a-zA-Z0-9_-]/g, "_");
  const uniqueId = crypto.randomUUID();
  return path.join(safeUserId, `${uniqueId}${ext}`);
}

export async function saveUploadedFile({ storageKey, buffer }) {
  const filePath = resolveSafeFilePath(storageKey);
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, buffer);
  return storageKey;
}

export async function openUploadedFileStream(storageKey) {
  const filePath = resolveSafeFilePath(storageKey);
  try {
    await fsp.access(filePath);
  } catch {
    const err = new Error("Uploaded file not found on server.");
    err.status = 404;
    throw err;
  }
  return fs.createReadStream(filePath);
}

export async function deleteUploadedFile(storageKey) {
  if (!storageKey) return;
  const filePath = resolveSafeFilePath(storageKey);
  try {
    await fsp.unlink(filePath);
  } catch (err) {
    if (err.code !== "ENOENT") {
      throw err;
    }
  }
}
