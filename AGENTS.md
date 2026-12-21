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
- Multi-root workspace: `/Users/bibul/My Files/WorkSpace/resume-ats.code-workspace`
- Sibling frontend repo: `../resume-ats-web` (read `../resume-ats-web/AGENTS.md` for full frontend conventions)
- Local dev ports: backend `http://localhost:5000/api` (`npm run dev`), frontend `http://localhost:5173` (`npm run dev`, allowed via `FRONTEND_URL` CORS origin), health check `GET /api/health`
- Env var names (from `.env.example`): `PORT`, `NODE_ENV`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_STORAGE_CONTAINER_NAME`
- Database scripts: `npm run db:migrate`, `npm run db:seed`, `npm run db:migrate:dev -- --name <name>`, `npm run db:migrate:status`, `npm run db:studio`

### Frontend Contract (`resume-ats-web`)
- **Stack**: React 19 + Vite (JS), Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, `lucide-react`.
- **Key files**:
  - `../resume-ats-web/src/api.js` — `apiRequest()` and `downloadResumeFile()` using `VITE_API_BASE_URL` (default `http://localhost:5000/api`); sends `credentials: "include"` and `Authorization: Bearer <token>` (`localStorage` key `resume_ats_token`).
  - `../resume-ats-web/src/context/AuthContext.jsx` — auth state (`user`, `login`, `register`, `logout`).
  - `../resume-ats-web/src/components/` — `Layout.jsx`, `ProtectedRoute.jsx`, `ScoreBadge.jsx`.
  - `../resume-ats-web/src/App.jsx` — routes: `/login`, `/register`, `/` (`Dashboard`), `/resumes` (`Resumes`), `/jobs` (`Jobs`), `/scans/:id` (`ScanReport`).
- When changing API shapes, status codes, or auth behavior, update both repos together and keep frontend/backend contracts in sync.
