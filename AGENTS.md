# resume-ats-api

Backend API for the candidate-focused Resume ATS app (separate repo from `resume-ats-web`).

## Tech Stack
- Node.js (ESM, JavaScript) + Express
- PostgreSQL + Prisma ORM
- JWT Auth (`bcryptjs` + `jsonwebtoken`, HTTP-only cookie & Bearer header)
- Azure Blob Storage (`@azure/storage-blob`)
- Resume parsing (`pdf-parse` for `.pdf`, `mammoth` for `.docx`)
- Google Gemini AI (`@google/genai`)

## Folder Map
- `prisma/schema.prisma` — 4 models: `User`, `Resume`, `JobDescription`, `Scan`
- `src/index.js` — entry point & startup warnings
- `src/app.js` — Express middleware & `/api/*` route mounting
- `src/config.js` — env config & placeholder-key checks
- `src/db.js` — PrismaClient singleton
- `src/middleware/` — `auth.js`, `error.js`
- `src/routes/` — `auth.js`, `resumes.js`, `jobs.js`, `scans.js`
- `src/services/` — `storage.js` (Azure Blob), `parser.js` (PDF/DOCX), `gemini.js` (AI scoring)

## Conventions
- Keep things simple; no Redis, no queue, no TypeScript, no extra abstraction layers.
- Scope every resource query by `userId: req.user.id`.
- Delete Azure Blob object when deleting a `Resume`.
- Return clear `4xx/5xx` JSON `{ error: "..." }` messages (especially if placeholder keys are still in `.env`).

## Security
- Never read, write, search, or modify `.env`, `.env.*` (except `.env.example`, `.env.sample`, `.env.template`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `credentials.json`, `.aws/credentials`, `.npmrc`, `.netrc`, or SSH private keys.
- Never run commands that print environment variables or secret file contents.
- Use `.env.example` when you need environment variable names.

## Workspace & Cross-Repo Context
- Part of the multi-repo **Resume ATS** project in parent folder `..` (single source of truth: [`../AGENTS.md`](../AGENTS.md), workspace file: [`../resume-ats.code-workspace`](../resume-ats.code-workspace)).
- **Before changing API routes, request/response shapes, auth, Prisma models, scan output fields, CORS, or shared env vars**, check `../AGENTS.md` (Repository Registry & Cross-Repo Change Matrix) to find every affected consumer repo (currently `../resume-ats-web`, plus any future repos added to the parent folder).
- Local dev: `http://localhost:5000/api` (`npm run dev`), health check `GET http://localhost:5000/api/health`, frontend CORS origin set via `FRONTEND_URL`.
- Env var names (from `.env.example`): `PORT`, `NODE_ENV`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SEED_USER_PASSWORD`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_STORAGE_CONTAINER_NAME`.
- Database scripts: `npm run db:migrate`, `npm run db:seed`, `npm run db:migrate:dev -- --name <name>`, `npm run db:migrate:status`, `npm run db:studio`.
