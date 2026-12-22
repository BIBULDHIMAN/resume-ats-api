# Resume ATS API (`resume-ats-api`)

Simple backend API for Resume ATS built with Node.js, Express, Prisma, PostgreSQL, Azure Blob Storage, and Google Gemini AI.

## 1. Install Dependencies
```bash
npm install
```

## 2. Replace Placeholder Keys in `.env`
Open `.env` and replace these fake values with your real credentials:
- `DATABASE_URL` — PostgreSQL connection string (e.g. local Postgres or Azure Database for PostgreSQL)
- `JWT_SECRET` — any long random secret string
- `GEMINI_API_KEY` — your Gemini API key from Google AI Studio
- `AZURE_STORAGE_CONNECTION_STRING` — your Azure Storage Account connection string
- `AZURE_STORAGE_CONTAINER_NAME` — blob container name (default: `resumes`, auto-created on first upload)
- `FRONTEND_URL` — URL of `resume-ats-web` (default: `http://localhost:5173`)
- `SEED_USER_PASSWORD` — password used for sample users when seeding the database

## 3. Set Up Database
```bash
npm run db:migrate        # apply migrations and generate Prisma client
npm run db:seed           # seed sample users (idempotent)
```
Or run both together:
```bash
node scripts/migrate.js --seed
```
To create a new migration after changing `prisma/schema.prisma`:
```bash
npm run db:migrate:dev -- --name <migration_name>
```
Set `SEED_USER_PASSWORD` before seeding. There is no default password. Seeded users are `alice@example.com`, `bob@example.com`, and `carol@example.com`.

## 4. Run Server
```bash
npm run dev
```
Health check: `GET http://localhost:5000/api/health`

## Deploy to Azure App Service

The existing `Build and deploy Node.js app to Azure Web App - ats-resume-api` workflow deploys on pushes to `main` and can also be started manually from the Actions tab. It uses the Azure OIDC credentials already configured in GitHub and updates the App Service settings before deployment.

In the **resume-ats-api** repository, configure these values under **Settings → Secrets and variables → Actions**:

- Repository variable `FRONTEND_URL` — deployed frontend origin, such as `https://your-site.azurestaticapps.net`
- Optional repository variable `AZURE_STORAGE_CONTAINER_NAME` — defaults to `resumes`
- Repository secrets `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, and `AZURE_STORAGE_CONNECTION_STRING`

The Azure identity used by the workflow must be allowed to update App Service settings as well as deploy the app. The workflow sets the startup command to `npm start`; App Service provides `PORT`.

## API Routes
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/resumes` (multipart field `file`, optional `title`), `GET /api/resumes`, `GET /api/resumes/:id`, `GET /api/resumes/:id/download`, `DELETE /api/resumes/:id`
- `POST /api/jobs`, `GET /api/jobs`, `GET /api/jobs/:id`, `PATCH /api/jobs/:id`, `DELETE /api/jobs/:id`
- `POST /api/scans` (`{ resumeId, jobDescriptionId }`), `GET /api/scans`, `GET /api/scans/:id`, `DELETE /api/scans/:id`
