# FlowState AI — Current State (End of Week 1)

> **Last updated:** End of Week 1 sprint  
> **Branch:** `main` — no uncommitted changes  
> **Purpose:** Reference document for Bob. Describes exactly what has been built, what is stubbed, and what is missing before Week 2 feature work begins.

---

## Repository Layout

```
flowstate-ai/                   ← npm workspaces root
├── agents/                     ← Planning docs (PRD, SRS, week plan, this file)
├── backend/                    ← NestJS application
│   ├── src/
│   │   ├── app.module.ts       ← Root module; registers all feature modules
│   │   ├── main.ts             ← Bootstrap: CORS, /health, port from env
│   │   ├── supabase/           ← Shared SupabaseService (reads env creds)
│   │   ├── prompts/            ← All LLM prompt templates (NFR-14 compliant)
│   │   ├── project/            ← /api/project handler (stub)
│   │   ├── stuck/              ← /api/stuck handler (stub)
│   │   ├── review/             ← /api/review handler (stub)
│   │   ├── notify/             ← /api/notify handler (stub)
│   │   └── kanban/             ← /api/projects/:id + /api/tasks/:id/column (stubs)
│   └── supabase/migrations/    ← 001_initial_schema.sql + 002_seed.sql
├── frontend/                   ← React 19 + Vite 8 + Tailwind 4 application
│   └── src/
│       ├── api/                ← axios client + typed command functions + response types
│       └── components/
│           ├── layout/AppLayout.tsx   ← Two-panel flex layout (chat left, kanban right)
│           ├── chat/ChatPanel.tsx     ← Command input + message history
│           └── kanban/                ← KanbanBoard, KanbanColumn, TaskCard
├── .github/workflows/ci.yml   ← GitHub Actions: lint + build for both workspaces
├── render.yaml                 ← Render Blueprint: backend web service + frontend static site
└── package.json                ← Root workspaces, Husky pre-commit hook, Prettier
```

---

## Tech Stack (locked)

| Layer    | Technology                                  | Version pinned      |
| -------- | ------------------------------------------- | ------------------- |
| Frontend | React                                       | 19.2.7              |
| Frontend | Vite                                        | 8.1.1               |
| Frontend | TypeScript                                  | ~6.0.2              |
| Frontend | Tailwind CSS                                | 4.3.3 (Vite plugin) |
| Frontend | `@hello-pangea/dnd`                         | 18.0.1              |
| Frontend | axios                                       | 1.7.9               |
| Backend  | NestJS                                      | 11.x                |
| Backend  | TypeScript                                  | 5.7.3               |
| Backend  | `@nestjs/config` (ConfigModule)             | 4.0.4               |
| Backend  | `@supabase/supabase-js`                     | 2.110.7             |
| Database | Supabase (Postgres, hosted)                 | —                   |
| Hosting  | Render (both frontend static + backend web) | —                   |
| Node     | `.nvmrc` pins version for team consistency  | —                   |
| Lint/fmt | ESLint + Prettier + Husky pre-commit hook   | —                   |

---

## Backend — Module & Endpoint Inventory

All six SRS Section 8.2 endpoints are wired and return **hardcoded stub payloads**. No LLM calls, no DB reads or writes from feature code.

| Method  | Path                    | Module        | Service method          | Stub payload                                                                                       |
| ------- | ----------------------- | ------------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| `POST`  | `/api/project`          | ProjectModule | `stub(body)`            | `{ branch: "new", tasks: [], gaps: [] }`                                                           |
| `POST`  | `/api/stuck`            | StuckModule   | `stub(body)`            | `{ diagnostic_questions: ["What specifically is blocking you right now?"] }`                       |
| `POST`  | `/api/review`           | ReviewModule  | `stub(body)`            | `{ persona: "Technical Reviewer", feedback: "stub…", suggested_tasks: [] }`                        |
| `POST`  | `/api/notify`           | NotifyModule  | `stub(body)`            | `{ reminder_id: "stub-uuid", scheduled_time: "2026-01-01T00:00:00Z", delivery_status: "pending" }` |
| `PATCH` | `/api/tasks/:id/column` | KanbanModule  | `stubMoveColumn(id, …)` | `{ task_id: ":id", column: <sent value or "in_progress"> }`                                        |
| `GET`   | `/api/projects/:id`     | KanbanModule  | `stubGetProject(id)`    | `{ id: ":id", name: "stub project", tasks: [], sessions: [] }`                                     |
| `GET`   | `/health`               | main.ts       | inline                  | `{ status: "ok" }`                                                                                 |

### CORS

- `http://localhost:5173` (Vite dev) always allowed.
- `process.env.FRONTEND_URL` (set on Render) also allowed — filtered if empty.

### SupabaseService

- Lives at [`backend/src/supabase/supabase.service.ts`](../backend/src/supabase/supabase.service.ts).
- Instantiates `@supabase/supabase-js` client from `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` via ConfigService.
- Exported as `.db` getter. **Not yet called by any feature service** — plumbing is in place but Week 1 stubs bypass it.

### Prompt Constants

- All LLM prompt templates are in [`backend/src/prompts/prompts.constants.ts`](../backend/src/prompts/prompts.constants.ts) (NFR-14 compliant — single location).
- Exported constants: `PROJECT_SYSTEM_PROMPT`, `STUCK_STAGE1_SYSTEM_PROMPT`, `STUCK_STAGE2_SYSTEM_PROMPT`, `REVIEW_SYSTEM_PROMPT`.
- Placeholder tokens use `{UPPER_SNAKE_CASE}` convention for runtime substitution.
- **Not yet imported** by any service — ready for Week 2.

---

## Database — Supabase Schema

Migrations committed to [`backend/supabase/migrations/`](../backend/supabase/migrations/).

### Tables (all created by `001_initial_schema.sql`)

| Table                | Key columns / constraints                                                                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`              | `id UUID PK`, `email VARCHAR UNIQUE`, `created_at`                                                                                                                                            |
| `projects`           | `id UUID PK`, `user_id FK→users`, `name`, `state CHECK('active'\|'archived')`                                                                                                                 |
| `personas`           | `id UUID PK`, `name VARCHAR UNIQUE`, `description`, `prompt_framing`                                                                                                                          |
| `tasks`              | `id UUID PK`, `project_id FK→projects`, `title`, `description`, `column CHECK(...)`, `created_by_command CHECK(...)`, `diagnosis_session_id FK→diagnosis_sessions (nullable)`                 |
| `task_history`       | `id UUID PK`, `task_id FK→tasks`, `from_column` (nullable, NULL on creation), `to_column`, `changed_at` — **APPEND-ONLY**                                                                     |
| `diagnosis_sessions` | `id UUID PK`, `project_id FK→projects`, `task_id FK→tasks (nullable)`, `questions_asked JSONB`, `answers JSONB`, `block_type CHECK(overwhelm\|boredom\|fear\|no_direction)`, `response_given` |
| `review_sessions`    | `id UUID PK`, `project_id FK→projects`, `task_id FK→tasks (nullable)`, `persona_id FK→personas`, `feedback`, `generated_task_ids JSONB`                                                       |
| `reminders`          | `id UUID PK`, `task_id FK→tasks`, `scheduled_time TIMESTAMPTZ`, `delivery_status CHECK(pending\|delivered\|failed)`                                                                           |

### Indexes

`projects.user_id`, `tasks.project_id`, `tasks.column`, `task_history.task_id`, `diagnosis_sessions.project_id`, `review_sessions.project_id`, `reminders.scheduled_time`, `reminders.delivery_status`.

### Seed data (`002_seed.sql`)

- Demo user: `id = 00000000-0000-0000-0000-000000000001`, `email = demo@flowstate.ai` (fixed UUID for fixture referencing).
- 3 personas: **Technical Reviewer**, **Big-Picture Editor**, **Target-Audience Stand-in** — each with a full `prompt_framing` string.

---

## Frontend — Component & API Inventory

### Layout

- [`AppLayout.tsx`](../frontend/src/components/layout/AppLayout.tsx): fixed two-column flex, full viewport height. Chat panel is `w-[420px]` fixed width; kanban fills the rest.
- Vite boilerplate fully removed; `App.tsx` renders only `<AppLayout />`.

### Chat Panel ([`ChatPanel.tsx`](../frontend/src/components/chat/ChatPanel.tsx))

- Local state: `messages[]`, `input`, `loading`.
- Parses first word of input as a slash command (`/project`, `/stuck`, `/review`, `/notify`).
- `dispatchCommand()` calls the appropriate API function and formats a plaintext reply.
- Non-command input returns a help hint.
- Error handling: shows `⚠️ Something went wrong — is the backend running?` on any API failure.
- **Known gap:** chat response is plain text / JSON dump — no rich rendering yet. Tasks returned by `/project` are displayed raw but **not yet pushed to the KanbanBoard** (the two panels are not wired together in state).

### Kanban Board ([`KanbanBoard.tsx`](../frontend/src/components/kanban/KanbanBoard.tsx))

- Wraps `@hello-pangea/dnd` `DragDropContext`.
- 4 columns: `todo`, `in_progress`, `stuck`, `done` (with accent colour classes).
- `initialTasks` prop — defaults to empty; parent must pass tasks to populate.
- **Optimistic update** on drag: column is updated locally, `PATCH /api/tasks/:id/column` is called, reverts on failure.
- `KanbanColumn.tsx`: renders `Droppable` + `Draggable` wrappers, highlights drop zone on drag-over.
- `TaskCard.tsx`: shows `title`, optional `description`, and `created_by_command` badge.

### API Layer

- [`client.ts`](../frontend/src/api/client.ts): axios instance, `baseURL` from `VITE_API_BASE_URL` env var (defaults to `http://localhost:3000`).
- [`commands.ts`](../frontend/src/api/commands.ts): 6 typed functions — `apiInvokeProject`, `apiInvokeStuck`, `apiInvokeReview`, `apiScheduleNotify`, `apiMoveColumn`, `apiGetProject`.
- [`types.ts`](../frontend/src/api/types.ts): `ProjectResponse`, `StuckResponse`, `StuckStage2Response`, `ReviewResponse`, `NotifyResponse`, `Task`, `ProjectStateResponse`, `MoveColumnResponse` — all matching SRS Section 5.4 schemas.

---

## Environment Variables

| Variable                    | Where           | Purpose                                      |
| --------------------------- | --------------- | -------------------------------------------- |
| `SUPABASE_URL`              | `backend/.env`  | Supabase project URL                         |
| `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env`  | Supabase service role key (never committed)  |
| `PORT`                      | `backend/.env`  | NestJS listen port (default `3000`)          |
| `LLM_API_KEY`               | `backend/.env`  | LLM provider API key (Claude or GPT-4o, TBD) |
| `FRONTEND_URL`              | `backend/.env`  | Render frontend URL for CORS allowlist       |
| `VITE_API_BASE_URL`         | `frontend/.env` | Backend base URL used by axios client        |

---

## CI/CD

### GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml))

- Triggers on every push and PR to any branch.
- 4 jobs: `lint-backend` → `build-backend` (sequential), `lint-frontend` → `build-frontend` (sequential).
- Uses `.nvmrc` for Node version; `HUSKY: 0` env var skips git hooks in CI.

### Render ([`render.yaml`](../render.yaml))

- **Backend** (`flowstate-ai-backend`): Node web service, Oregon region, free plan, `healthCheckPath: /health`, build = `npm install && npm run build`, start = `node dist/main.js`.
- **Frontend** (`flowstate-ai-frontend`): Static site, Oregon region, free plan, `staticPublishPath: dist`.
- Secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `LLM_API_KEY`, `FRONTEND_URL`, `VITE_API_BASE_URL`) all set `sync: false` — must be configured in Render dashboard, never committed.

---

## What is NOT Done (Week 2 starting point)

### Critical gaps before any real feature work

| Gap                                                                                                                      | Impact                               |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| **LLM provider not chosen** — `LLM_API_KEY` env var exists but no SDK is installed or called                             | Blocks all 4 command implementations |
| **No real service logic** — every `*.service.ts` returns hardcoded stubs                                                 | All commands are fake                |
| **Chat ↔ Kanban not wired** — `/project` response tasks never reach `KanbanBoard`                                        | Core UX loop broken                  |
| **SupabaseService never called** — DB reads/writes not implemented in any feature service                                | No persistence                       |
| **`/stuck` is single-stage** — Stage 2 (block type classification + targeted response) has prompt but no endpoint        | Incomplete feature                   |
| **No task history writes** — `task_history` table exists but `PATCH /api/tasks/:id/column` stub never inserts rows       | Shared memory broken                 |
| **No project_id flow** — frontend never creates or fetches a real project; `project_id` is always undefined in API calls | Multi-session unusable               |

### Open decisions (from Week 1 plan)

- **LLM provider:** Claude vs GPT-4o — must be resolved before Week 2 starts.
- **Real-time updates:** WebSocket / SSE vs polling — polling is safe MVP fallback.
- **Pattern-tracking:** real feature or demo-only seeded data.

---

## Key Architectural Rules (do not break)

1. **Every command must read from and write to shared Supabase state** — no command may work in isolation (PRD Section 7 "guardrail").
2. **All prompt templates live only in `prompts.constants.ts`** — never inline prompts in service files (SRS NFR-14).
3. **`task_history` is append-only** — no UPDATE or DELETE on that table, ever.
4. **`LLM_API_KEY` and Supabase secrets are never committed** — use `.env` locally, Render dashboard in production.
5. **One NestJS module per command** (SRS NFR-13) — do not merge command logic across modules.
