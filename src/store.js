import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, "..", "data");
export const DB_FILE = path.join(DATA_DIR, "db.json");

const EMPTY_DB = {
  users: [],
  resumes: [],
  jobDescriptions: [],
  scans: [],
};

let writeQueue = Promise.resolve();

async function ensureDbFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify(EMPTY_DB, null, 2), "utf8");
  }
}

export async function readDb() {
  await ensureDbFile();
  const raw = await fs.readFile(DB_FILE, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    resumes: Array.isArray(parsed.resumes) ? parsed.resumes : [],
    jobDescriptions: Array.isArray(parsed.jobDescriptions) ? parsed.jobDescriptions : [],
    scans: Array.isArray(parsed.scans) ? parsed.scans : [],
  };
}

function enqueueWrite(mutator) {
  const operation = writeQueue.then(async () => {
    const db = await readDb();
    const result = await mutator(db);
    const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), "utf8");
    await fs.rename(tmpFile, DB_FILE);
    return result;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

export function generateId() {
  return crypto.randomUUID();
}

function sortByCreatedDesc(items) {
  return [...items].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

// Users
export async function findUserByEmail(email) {
  const db = await readDb();
  return db.users.find((u) => u.email === email) || null;
}

export async function findUserById(id) {
  const db = await readDb();
  return db.users.find((u) => u.id === id) || null;
}

export async function createUser({ name, email, passwordHash }) {
  return enqueueWrite((db) => {
    const user = {
      id: generateId(),
      name,
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    return user;
  });
}

export async function upsertUser({ name, email, passwordHash }) {
  return enqueueWrite((db) => {
    const existing = db.users.find((u) => u.email === email);
    if (existing) {
      return existing;
    }
    const user = {
      id: generateId(),
      name,
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    return user;
  });
}

// Resumes
export async function createResume(data) {
  return enqueueWrite((db) => {
    const resume = {
      id: generateId(),
      ...data,
      createdAt: new Date().toISOString(),
    };
    db.resumes.push(resume);
    return resume;
  });
}

export async function listResumesByUser(userId) {
  const db = await readDb();
  const userResumes = sortByCreatedDesc(db.resumes.filter((r) => r.userId === userId));
  return userResumes.map(({ extractedText, blobKey, ...rest }) => ({
    ...rest,
    _count: {
      scans: db.scans.filter((s) => s.resumeId === rest.id).length,
    },
  }));
}

export async function findResumeForUser(id, userId) {
  const db = await readDb();
  return db.resumes.find((r) => r.id === id && r.userId === userId) || null;
}

export async function deleteResumeById(id) {
  return enqueueWrite((db) => {
    db.resumes = db.resumes.filter((r) => r.id !== id);
    db.scans = db.scans.filter((s) => s.resumeId !== id);
  });
}

// Job Descriptions
export async function createJob(data) {
  return enqueueWrite((db) => {
    const job = {
      id: generateId(),
      ...data,
      createdAt: new Date().toISOString(),
    };
    db.jobDescriptions.push(job);
    return job;
  });
}

export async function listJobsByUser(userId) {
  const db = await readDb();
  const userJobs = sortByCreatedDesc(
    db.jobDescriptions.filter((j) => j.userId === userId)
  );
  return userJobs.map((job) => ({
    ...job,
    _count: {
      scans: db.scans.filter((s) => s.jobDescriptionId === job.id).length,
    },
  }));
}

export async function findJobForUser(id, userId) {
  const db = await readDb();
  return db.jobDescriptions.find((j) => j.id === id && j.userId === userId) || null;
}

export async function updateJobById(id, patch) {
  return enqueueWrite((db) => {
    const idx = db.jobDescriptions.findIndex((j) => j.id === id);
    if (idx === -1) return null;
    const updated = { ...db.jobDescriptions[idx], ...patch };
    db.jobDescriptions[idx] = updated;
    return updated;
  });
}

export async function deleteJobById(id) {
  return enqueueWrite((db) => {
    db.jobDescriptions = db.jobDescriptions.filter((j) => j.id !== id);
    db.scans = db.scans.filter((s) => s.jobDescriptionId !== id);
  });
}

// Scans
function hydrateScan(scan, db) {
  const resume = db.resumes.find((r) => r.id === scan.resumeId);
  const job = db.jobDescriptions.find((j) => j.id === scan.jobDescriptionId);
  return {
    ...scan,
    resume: resume
      ? { id: resume.id, title: resume.title, fileName: resume.fileName }
      : { id: scan.resumeId, title: "Deleted resume", fileName: "" },
    jobDescription: job
      ? { id: job.id, title: job.title, company: job.company }
      : { id: scan.jobDescriptionId, title: "Deleted job", company: null },
  };
}

export async function createScan(data) {
  return enqueueWrite((db) => {
    const scan = {
      id: generateId(),
      ...data,
      createdAt: new Date().toISOString(),
    };
    db.scans.push(scan);
    return hydrateScan(scan, db);
  });
}

export async function listScansByUser(userId) {
  const db = await readDb();
  return sortByCreatedDesc(db.scans.filter((s) => s.userId === userId)).map((scan) =>
    hydrateScan(scan, db)
  );
}

export async function findScanForUser(id, userId) {
  const db = await readDb();
  const scan = db.scans.find((s) => s.id === id && s.userId === userId);
  return scan ? hydrateScan(scan, db) : null;
}

export async function deleteScanById(id) {
  return enqueueWrite((db) => {
    db.scans = db.scans.filter((s) => s.id !== id);
  });
}
