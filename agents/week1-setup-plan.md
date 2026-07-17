# FlowState AI — Week 1 Setup Plan

**Goal:** Framework setup + basic backend routing. No CRUD yet.
**Scope boundary:** By end of week the repo compiles, the monorepo structure is in place, NestJS boots with one stubbed route per command, Supabase schema is applied, and the React shell renders two empty panels (chat + kanban). No real LLM calls, no database writes from feature code.

**Auth decision (locked):** Minimal single demo account — one hardcoded user seeded in Supabase. `user_id` FK on `projects` table from day one so the schema never needs a breaking change.

**LLM decision (still open):** Claude vs GPT-4o. This week we only wire the plumbing — the provider choice doesn't block any task below.

---

## Sub-Tasks

---

### Sub-Task 1 — Monorepo scaffold & tooling

**Status:** [ ] pending

**Intent**
Establish the single repository that both backend and frontend teams work in, with consistent tooling (Node version, package manager, linting, formatting, git hooks). Getting this right before anyone writes feature code prevents the classic "my branch won't build on your machine" problem.

**Expected Outcomes**

- A single Git repo with `/backend` (NestJS) and `/frontend` (React/Vite) workspaces.
- Both projects boot locally with a single command each (`npm run dev` or equivalent).
- ESLint + Prettier configured and enforced via a pre-commit hook (Husky + lint-staged).
- `.env.example` files in both workspaces listing every required environment variable (no secrets committed).
- `README.md` updated with local dev setup instructions.

**Todo List**

1. Init the repo root with a `package.json` (workspaces) or `pnpm-workspace.yaml` if using pnpm.
2. Scaffold NestJS backend under `/backend` using the Nest CLI (`nest new backend --skip-git`).
3. Scaffold React + Vite frontend under `/frontend` (`npm create vite@latest frontend -- --template react-ts`).
4. Add `.nvmrc` / `.node-version` pinning the Node version for the whole team.
5. Configure ESLint (with TypeScript support) and Prettier at the root level; extend into both workspaces.
6. Install Husky and lint-staged; add a pre-commit hook that runs `lint-staged` on changed files.
7. Add `.env.example` to `/backend` (vars: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PORT`, `LLM_API_KEY`) and `/frontend` (vars: `VITE_API_BASE_URL`).
8. Update `README.md` with: prerequisites, `cp .env.example .env` step, `npm install`, `npm run dev` instructions for both.

**Relevant Context**

- Hosting target: Render (both frontend and backend) — keep build commands simple.
- TypeScript is required in both workspaces (SRS Section 2.5).

**🔖 Git Checkpoint**
`chore: monorepo scaffold, tooling, and lint setup`

---

### Sub-Task 2 — Supabase project & schema migration

**Status:** [ ] pending

**Intent**
Apply the full database schema from SRS Section 7.2 to a real Supabase project. Doing this now — before any feature code — means backend developers can immediately write typed queries against real tables rather than mocking everything, and it surfaces schema design issues early while they're cheap to fix.

**Expected Outcomes**

- A Supabase project exists (free tier).
- All 7 tables applied and visible in the Supabase dashboard: `users`, `projects`, `tasks`, `task_history`, `diagnosis_sessions`, `review_sessions`, `personas`, `reminders`.
- Migration SQL file(s) committed to `/backend/supabase/migrations/` so the schema is reproducible.
- A seed file that inserts the single demo user and 3 starter personas (Technical Reviewer, Big-Picture Editor, Target-Audience Stand-in).
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` filled into local `.env` (not committed).

**Todo List**

1. Create a new Supabase project via the dashboard.
2. Write `001_initial_schema.sql` in `/backend/supabase/migrations/` containing all `CREATE TABLE` statements from SRS Section 7.2, **plus** a `users` table (`id UUID PK`, `email VARCHAR NOT NULL UNIQUE`, `created_at TIMESTAMPTZ`) and a `user_id UUID NOT NULL FK → users.id` column on `projects`.
3. Run the migration against Supabase (via the SQL editor or Supabase CLI).
4. Write `002_seed.sql`:
   - Insert demo user: `id = <fixed UUID>`, `email = 'demo@flowstate.ai'`.
   - Insert the 3 personas from SRS Section 5.7 with their `prompt_framing` values.
5. Run seed against Supabase.
6. Commit both migration files. Add Supabase credentials to local `.env` (never commit).
7. Optionally install `supabase` CLI locally and document the `supabase db pull` workflow in README for future schema changes.

**Relevant Context**

- Schema source of truth: SRS Section 7.2.
- Auth decision (locked): single demo user seeded, `user_id` FK on `projects` so the schema is extensible.
- `task_history` is append-only — document this constraint in a SQL comment on the table definition.
- `personas` data is fixed for MVP; seeding them in SQL avoids the need for an admin UI.

**🔖 Git Checkpoint**
`chore: supabase schema migrations and seed data`

---

### Sub-Task 3 — NestJS backend: module structure + stubbed command routes

**Status:** [ ] pending

**Intent**
Wire up the NestJS application with the correct module layout (one module per command, per SRS NFR-13) and stub out every API endpoint from SRS Section 8.2. The stubs return hardcoded JSON — no LLM calls, no DB writes yet. This lets the frontend team integrate immediately without waiting for real logic.

**Expected Outcomes**

- NestJS app boots cleanly.
- Five modules exist: `ProjectModule`, `StuckModule`, `ReviewModule`, `NotifyModule`, `KanbanModule`.
- A `SupabaseModule` (or service) is set up as a shared provider, reading credentials from `process.env`.
- A `PromptsModule` (or constants file) exists at a single, clearly located path — this is where all prompt templates from SRS Section 5.3 will live (NFR-14). Placeholder strings for now.
- All 6 endpoints from SRS Section 8.2 return a `200 OK` with a hardcoded stub payload matching the SRS JSON schemas (Section 5.4).
- A `GET /health` endpoint exists for deployment health checks.
- CORS is configured to allow the frontend dev server origin.

**Todo List**

1. Inside `/backend`, generate modules via Nest CLI:
   - `nest g module project` → `nest g controller project` → `nest g service project`
   - Repeat for `stuck`, `review`, `notify`, `kanban`.
2. Create `src/supabase/supabase.service.ts` — initializes `@supabase/supabase-js` client from env vars; export as a shared provider.
3. Create `src/prompts/prompts.constants.ts` — export named string constants for each system prompt template (placeholder text for now, real prompts added in a later subtask).
4. Wire routes:
   - `POST /api/project` → stub returns `{ branch: "new", tasks: [], gaps: [] }`
   - `POST /api/stuck` → stub returns `{ diagnostic_questions: ["What specifically is blocking you?"] }`
   - `POST /api/review` → stub returns `{ persona: "Technical Reviewer", feedback: "stub", suggested_tasks: [] }`
   - `POST /api/notify` → stub returns `{ reminder_id: "stub-uuid", scheduled_time: "2026-01-01T00:00:00Z" }`
   - `PATCH /api/tasks/:id/column` → stub returns `{ task_id: ":id", column: "in_progress" }`
   - `GET /api/projects/:id` → stub returns `{ id: ":id", tasks: [], sessions: [] }`
5. Add `GET /health` → returns `{ status: "ok" }`.
6. Configure CORS in `main.ts` to allow `http://localhost:5173` (Vite default).
7. Add a `ConfigModule` (NestJS) to handle `.env` loading via `@nestjs/config`.

**Relevant Context**

- SRS NFR-13: one NestJS module per command.
- SRS NFR-14: prompt templates in a single location.
- SRS Section 8.2: canonical endpoint list.
- SRS Section 5.4: stub payloads should match these schemas exactly so frontend integration doesn't break later.

**🔖 Git Checkpoint**
`feat(backend): module structure, stubbed command routes, supabase service`

---

### Sub-Task 4 — React frontend: shell layout (chat panel + kanban board)

**Status:** [ ] pending

**Intent**
Build the visual shell of the application — two panels side by side (chat + kanban) — wired to the backend's stub endpoints. No real state management yet; just fetch calls that display whatever the stubs return. This validates that the frontend can talk to the backend and that the layout is in place for feature work to slot into.

**Expected Outcomes**

- The app renders a two-panel layout: left = chat panel, right = kanban board.
- Chat panel has a text input and a "send" area that shows a message history list (initially empty).
- Kanban board shows 4 columns: To Do, In Progress, Stuck, Done (empty for now).
- Typing `/project test idea` in the chat input POSTs to `POST /api/project` and displays the stub response as a chat message.
- An `VITE_API_BASE_URL` env variable controls the backend URL (no hardcoded `localhost` in source).
- Basic responsive layout that doesn't break on a 1280px+ desktop viewport.

**Todo List**

1. Inside `/frontend`, install dependencies: `axios` (or native fetch wrapper), a drag-and-drop library (e.g. `@hello-pangea/dnd` — the maintained fork of `react-beautiful-dnd`), a CSS utility (Tailwind CSS recommended; install via `npx tailwindcss init`).
2. Create `src/api/client.ts` — an axios instance reading `import.meta.env.VITE_API_BASE_URL` as the base URL.
3. Create API call functions matching each endpoint (stub-safe, return the typed stub schemas from SRS 5.4).
4. Build `src/components/layout/AppLayout.tsx` — two-column flex/grid layout, left = `<ChatPanel />`, right = `<KanbanBoard />`.
5. Build `src/components/chat/ChatPanel.tsx` — message list + text input. On submit, parse the first word as a command (e.g. `/project`), call the appropriate API function, append the response to the message list.
6. Build `src/components/kanban/KanbanBoard.tsx` — 4 columns rendered from a static column config. No drag-and-drop logic yet, just the visual shell with `@hello-pangea/dnd` wrappers in place (empty droppables).
7. Add `src/components/kanban/KanbanColumn.tsx` and `src/components/kanban/TaskCard.tsx` as placeholder components.
8. Wire `AppLayout` into `App.tsx`; remove Vite boilerplate.

**Relevant Context**

- SRS Section 3.1: chat + kanban must be in the same view, reflecting the same state.
- SRS NFR-3: board updates without manual refresh — this is future work, but the component structure set up here must support it (no full-page re-renders).
- Drag-and-drop: full wiring comes in a later subtask; this week just proves the library loads and the column structure is correct.

**🔖 Git Checkpoint**
`feat(frontend): app shell layout, chat panel, kanban skeleton`

---

### Sub-Task 5 — CI/CD pipeline + Render deployment config

**Status:** [ ] pending

**Intent**
Get both services deploying from `main` automatically so the team always has a live URL to demo and test against, without anyone needing to manually push builds. Doing this in week 1 prevents the classic end-of-project crunch where deployment surprises pile up.

**Expected Outcomes**

- A GitHub Actions workflow runs lint + build checks on every push and pull request.
- The backend deploys to Render as a web service on merge to `main`.
- The frontend deploys to Render as a static site on merge to `main`.
- Both Render services have their environment variables set (via Render dashboard secrets, not committed `.env`).
- The live frontend URL can call the live backend URL (CORS configured for the Render domain, not just localhost).

**Todo List**

1. Create `.github/workflows/ci.yml`:
   - Trigger: `push` and `pull_request` on any branch.
   - Jobs: `lint-backend` (runs `npm run lint` in `/backend`), `build-backend` (runs `npm run build`), `lint-frontend`, `build-frontend`.
2. Create `render.yaml` at the repo root (Render Blueprint) defining:
   - `backend` web service: build command `cd backend && npm install && npm run build`, start command `node dist/main.js`, env var refs.
   - `frontend` static site: build command `cd frontend && npm install && npm run build`, publish dir `frontend/dist`.
3. Set Render environment variables via the dashboard (not in YAML): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `LLM_API_KEY`, `PORT`.
4. Set `VITE_API_BASE_URL` on the frontend Render static site to point to the backend Render URL.
5. Update `main.ts` CORS config to also allow the Render frontend domain (in addition to localhost).
6. Trigger a first deployment and verify both services are live and the health check responds.

**Relevant Context**

- Hosting: Render for both, per SRS Section 2.4.
- The CI job failing on lint should block merges — configure branch protection on `main` once the first CI run passes.

**🔖 Git Checkpoint**
`chore: github actions ci, render deployment blueprint`

---

## Git Checkpoint Summary

| Checkpoint                                                                  | Branch suggestion          | When             |
| --------------------------------------------------------------------------- | -------------------------- | ---------------- |
| `chore: monorepo scaffold, tooling, and lint setup`                         | `setup/monorepo-tooling`   | After Sub-Task 1 |
| `chore: supabase schema migrations and seed data`                           | `setup/supabase-schema`    | After Sub-Task 2 |
| `feat(backend): module structure, stubbed command routes, supabase service` | `feat/backend-stub-routes` | After Sub-Task 3 |
| `feat(frontend): app shell layout, chat panel, kanban skeleton`             | `feat/frontend-shell`      | After Sub-Task 4 |
| `chore: github actions ci, render deployment blueprint`                     | `setup/ci-deploy`          | After Sub-Task 5 |

---

## Open Items (must be resolved before Week 2)

| Item                                                    | Owner              | Notes                                                                |
| ------------------------------------------------------- | ------------------ | -------------------------------------------------------------------- |
| LLM provider choice (Claude vs GPT-4o)                  | Team               | Needed before Week 2 command implementation begins                   |
| Real-time update mechanism (WebSocket / SSE vs polling) | Backend + Frontend | Polling is the safe MVP fallback per SRS Section 12                  |
| Render account & billing confirmed                      | DevOps lead        | Free tier should cover demo; confirm limits                          |
| Supabase project URL + service role key shared securely | Backend lead       | Do NOT share in Slack plaintext — use a secrets manager or 1Password |
