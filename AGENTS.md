# resume-ats-api

Backend API for the candidate-focused Resume ATS app (separate repo from `resume-ats-web`).

## Tech Stack
- Node.js (ESM, JavaScript) + Express
- Local file-based storage (JSON store in `data/db.json` + uploaded resume files in `data/uploads/`)
- JWT Auth (`bcryptjs` + `jsonwebtoken`, HTTP-only cookie & Bearer header)
- Resume parsing (`pdf-parse` for `.pdf`, `mammoth` for `.docx`)
- Google Gemini AI (`@google/genai`)

## Folder Map
- `data/db.json` — local JSON store (`users`, `resumes`, `jobDescriptions`, `scans`)
- `data/uploads/` — local uploaded `.pdf`/`.docx` resume files scoped under `<userId>/`
- `scripts/seed.js` — optional seed script (`npm run seed`, reads `SEED_USER_PASSWORD`)
- `src/index.js` — entry point & startup warnings
- `src/app.js` — Express middleware & `/api/*` route mounting
- `src/config.js` — env config & placeholder-key checks
- `src/store.js` — atomic JSON file store with serialized writes & cascade deletes
- `src/middleware/` — `auth.js`, `error.js`
- `src/routes/` — `auth.js`, `resumes.js`, `jobs.js`, `scans.js`
- `src/services/` — `storage.js` (local disk), `parser.js` (PDF/DOCX), `gemini.js` (AI scoring)

## Conventions
- Keep things simple; no external database, no Redis, no queue, no TypeScript, no extra abstraction layers.
- Scope every resource query by `userId: req.user.id`.
- Delete local uploaded file when deleting a `Resume` (and cascade-delete related scans).
- Return clear `4xx/5xx` JSON `{ error: "..." }` messages (especially if placeholder keys are still in `.env`).

## Security
- Never read, write, search, or modify `.env`, `.env.*` (except `.env.example`, `.env.sample`, `.env.template`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `credentials.json`, `.aws/credentials`, `.npmrc`, `.netrc`, or SSH private keys.
- Never run commands that print environment variables or secret file contents.
- Use `.env.example` when you need environment variable names.
- Avoid committing real personal resumes or production user hashes in `data/` to a public repository.

## Workspace & Cross-Repo Context
- Part of the multi-repo **Resume ATS** project in parent folder `..` (single source of truth: [`../AGENTS.md`](../AGENTS.md), workspace file: [`../resume-ats.code-workspace`](../resume-ats.code-workspace)).
- **Before changing API routes, request/response shapes, auth, stored record shapes, scan output fields, CORS, or shared env vars**, check `../AGENTS.md` (Repository Registry & Cross-Repo Change Matrix) to find every affected consumer repo (currently `../resume-ats-web`, plus any future repos added to the parent folder).
- Local dev: `http://localhost:5000/api` (`npm run dev`), health check `GET http://localhost:5000/api/health`, frontend CORS origin set via `FRONTEND_URL`.
- Env var names (from `.env.example`): `PORT`, `NODE_ENV`, `FRONTEND_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SEED_USER_PASSWORD`, `GEMINI_API_KEY`, `GEMINI_MODEL`.
- Scripts: `npm run dev`, `npm start`, `npm run seed`.
