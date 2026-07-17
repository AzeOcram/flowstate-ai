# FlowState AI

> An AI-powered chatbot + shared-memory kanban board that guides creators through their full project lifecycle — from first idea to finished work.

## Stack

| Layer    | Tech                                                |
| -------- | --------------------------------------------------- |
| Frontend | React + Vite + TypeScript + Tailwind CSS            |
| Backend  | NestJS + TypeScript                                 |
| Database | Supabase (Postgres)                                 |
| LLM      | Claude or GPT-4o (structured JSON output)           |
| Hosting  | Render (frontend static site + backend web service) |

---

## Prerequisites

- Node.js `>=24.0.0` (see `.nvmrc`)
- npm `>=11.0.0`

---

## Local Setup

### 1. Clone & install

```bash
git clone https://github.com/your-org/flowstate-ai.git
cd flowstate-ai
npm install
```

This installs root-level tooling (Husky, lint-staged, Prettier) and sets up the pre-commit hook automatically.

### 2. Install workspace dependencies

```bash
# Backend
cd backend && npm install && cd ..

# Frontend
cd frontend && npm install && cd ..
```

### 3. Configure environment variables

```bash
# Backend
cp backend/.env.example backend/.env
# → fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PORT, LLM_API_KEY

# Frontend
cp frontend/.env.example frontend/.env
# → VITE_API_BASE_URL defaults to http://localhost:3000, change if needed
```

### 4. Run dev servers

```bash
# Backend (NestJS on :3000)
cd backend && npm run start:dev

# Frontend (Vite on :5173) — in a separate terminal
cd frontend && npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Database (Supabase)

All migrations live in `backend/supabase/migrations/`.

To apply from scratch:

1. Open your Supabase project's SQL Editor.
2. Run `001_initial_schema.sql`.
3. Run `002_seed.sql` (inserts demo user + personas).

See `backend/supabase/migrations/README.md` for more detail.

---

## Project Structure

```
flowstate-ai/
├── agents/               # PRD, SRS, and planning documents
├── backend/              # NestJS API
│   ├── src/
│   │   ├── project/      # /project command module
│   │   ├── stuck/        # /stuck command module
│   │   ├── review/       # /review command module
│   │   ├── notify/       # /notify command module
│   │   ├── kanban/       # Kanban board module
│   │   ├── supabase/     # Shared Supabase client
│   │   └── prompts/      # All LLM prompt template constants
│   └── supabase/
│       └── migrations/   # SQL migration files
├── frontend/             # React + Vite app
│   └── src/
│       ├── api/          # API client + typed fetch functions
│       └── components/
│           ├── layout/   # AppLayout (two-panel shell)
│           ├── chat/     # ChatPanel
│           └── kanban/   # KanbanBoard, KanbanColumn, TaskCard
├── .github/workflows/    # CI (lint + build on every PR)
└── render.yaml           # Render deployment blueprint
```

---

## Git Commit Conventions

This project uses [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(backend): add /project stub route
fix(frontend): correct column drop zone sizing
chore: update supabase migration with new index
```

---

## Commands (Slash Commands)

| Command    | Purpose                                                                        |
| ---------- | ------------------------------------------------------------------------------ |
| `/project` | Turn an idea into a structured, gap-checked task list → seeds the kanban board |
| `/stuck`   | Diagnose _why_ you're blocked before offering help                             |
| `/review`  | Persona-framed feedback on work-in-progress; converts to tasks                 |
| `/notify`  | Schedule a reminder tied to a specific task                                    |
