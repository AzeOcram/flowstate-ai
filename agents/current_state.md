# FlowState AI — Current State (End of Week 2)

> **Last updated:** End of Week 2 sprint  
> **Branch:** `main` — no uncommitted changes  
> **Purpose:** Reference document for Bob. Describes the live infrastructure after Week 2 build.

---

## Repository Layout

```
flowstate-ai/
├── agents/                         ← Planning docs + this file
├── backend/
│   └── src/
│       ├── app.module.ts           ← Root module (global: Supabase, Llm, Context)
│       ├── main.ts                 ← Bootstrap: CORS, /health, port
│       ├── llm/                    ← LlmService — GPT-4o structured output, retry logic
│       ├── context/                ← ContextService — assembles project state for prompts
│       ├── shared/                 ← sse.types.ts + sseWrap() utility
│       ├── supabase/               ← SupabaseService (global)
│       ├── prompts/                ← All prompt templates (NFR-14)
│       ├── project/                ← REAL: creates project, LLM task breakdown, DB writes
│       ├── stuck/                  ← REAL: two-stage diagnosis, session tokens, DB write
│       ├── review/                 ← REAL: persona fetch, LLM feedback, accept-tasks
│       ├── notify/                 ← REAL: validates task+time, inserts reminders, setTimeout
│       └── kanban/                 ← REAL: getProject + moveColumn with task_history
└── frontend/
    └── src/
        ├── App.tsx                 ← projectId + tasks state, localStorage hydration
        ├── api/
        │   ├── client.ts           ← axios instance
        │   ├── commands.ts         ← typed API calls
        │   ├── types.ts            ← all response types (SRS 5.4 aligned)
        │   ├── streamCommand.ts    ← fetch+ReadableStream SSE consumer
        │   └── sse.types.ts        ← SseEvent type
        └── components/
            ├── layout/AppLayout.tsx    ← passes projectId/tasks/callbacks down
            ├── chat/ChatPanel.tsx      ← SSE dispatch, quick-replies for /stuck
            └── kanban/KanbanBoard.tsx  ← controlled (tasks prop), drag-and-drop
```

---

## Tech Stack (additions vs Week 1)

| Addition             | Detail                                                                           |
| -------------------- | -------------------------------------------------------------------------------- |
| `openai` npm package | GPT-4o structured JSON output                                                    |
| `LlmService`         | Single entry point for all LLM calls; retry once on bad JSON/schema              |
| `ContextService`     | Pulls tasks, task_history (last 50), diagnosis_sessions, review_sessions from DB |
| SSE (`@Sse()`)       | `/api/project`, `/api/stuck`, `/api/review` now stream events                    |
| `streamCommand.ts`   | Frontend fetch-based SSE consumer (POST → ReadableStream)                        |
| `localStorage`       | Persists `flowstate_project_id` across page reloads                              |

---

## Backend — Full Endpoint Inventory (all real, no stubs)

| Method       | Path                           | Handler                   | Behaviour                                                                                       |
| ------------ | ------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------------- |
| `POST` (SSE) | `/api/project`                 | ProjectService.invoke     | Creates project row if needed; LLM task breakdown; inserts tasks + task_history; streams result |
| `POST` (SSE) | `/api/stuck`                   | StuckService.stage1       | LLM diagnostic questions; stores session token (10-min TTL)                                     |
| `POST`       | `/api/stuck/respond`           | StuckService.stage2       | Retrieves token; LLM classifies block_type; inserts diagnosis_sessions                          |
| `POST` (SSE) | `/api/review`                  | ReviewService.invoke      | Fetches persona; LLM feedback; inserts review_sessions                                          |
| `GET`        | `/api/personas`                | ReviewService.getPersonas | Returns all personas from DB                                                                    |
| `POST`       | `/api/review/:id/accept-tasks` | ReviewService.acceptTasks | Inserts accepted tasks + task_history; updates review_sessions.generated_task_ids               |
| `POST`       | `/api/notify`                  | NotifyService.schedule    | Validates task + future time; inserts reminders; setTimeout delivery                            |
| `PATCH`      | `/api/tasks/:id/column`        | KanbanService.moveColumn  | Reads from_column; updates tasks; appends task_history (append-only)                            |
| `GET`        | `/api/projects/:id`            | KanbanService.getProject  | Real Supabase query: project + tasks                                                            |
| `GET`        | `/health`                      | main.ts inline            | `{ status: "ok" }`                                                                              |

### Global Modules (available to all feature modules via DI)

- **`SupabaseModule` (@Global)** — `SupabaseService.db` getter
- **`LlmModule` (@Global)** — `LlmService.chat(systemPrompt, userMessage, schemaName, schema)`
- **`ContextModule` (@Global)** — `ContextService.getProjectContext(projectId)` + `formatContextForPrompt(ctx)`

### LlmService behaviour

- Model: `gpt-4o`, `response_format: json_schema` (strict mode)
- On non-JSON or schema validation failure: retries **once** with schema reminder
- After two failures: throws `LlmError` — caught by `sseWrap()` and emitted as `{ type: 'error' }` event
- Test coverage: 5 Jest specs in `llm.service.spec.ts` (all passing)

---

## Frontend — Wiring Summary

### State (App.tsx)

- `projectId: string | null` — persisted in `localStorage('flowstate_project_id')`
- `tasks: Task[]` — controlled state; passed as prop to both panels
- On mount: reads `localStorage`, calls `GET /api/projects/:id`, hydrates `tasks`
- `handleProjectCreated(id)` — stores ID, updates state
- `handleNewProject()` — clears localStorage, resets both state fields

### ChatPanel.tsx

- Accepts `projectId`, `onProjectCreated`, `onTasksChange`, `onNewProject` props
- Uses `streamCommand()` for `/project`, `/stuck`, `/review`
- On `/project` SSE result: calls `onProjectCreated(project_id)` + `onTasksChange(tasks)`
- On `/stuck` Stage 1 result: renders **quick-reply buttons** (NFR-6 compliant); stores `session_token`
- On quick-reply tap: calls `apiStuckRespond({ session_token, answers })` → appends Stage 2 response
- On `/review` result: shows feedback + suggested task titles in chat
- On non-command input or missing project: shows clear guidance message
- Header shows "New project" button when a project is active

### KanbanBoard.tsx

- Now **controlled** (`tasks` + `onTasksChange` props — no local useState)
- Drag-and-drop calls `PATCH /api/tasks/:id/column` with optimistic update + revert on failure
- Renders live task count in header

---

## Database State

All tables live in Supabase (schema from Week 1 unchanged). Week 2 writes to:

- `projects` — inserted by `/api/project` on first call
- `tasks` — inserted by `/api/project` and `/api/review` accept-tasks
- `task_history` — appended on every task creation and every column move
- `diagnosis_sessions` — inserted by `/api/stuck/respond`
- `review_sessions` — inserted by `/api/review`
- `reminders` — inserted by `/api/notify`; `delivery_status` updated by setTimeout

---

## Environment Variables (updated)

| Variable                    | Where           | Change                         |
| --------------------------- | --------------- | ------------------------------ |
| `OPENAI_API_KEY`            | `backend/.env`  | **Renamed** from `LLM_API_KEY` |
| `SUPABASE_URL`              | `backend/.env`  | Unchanged                      |
| `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env`  | Unchanged                      |
| `PORT`                      | `backend/.env`  | Unchanged                      |
| `FRONTEND_URL`              | `backend/.env`  | Unchanged                      |
| `VITE_API_BASE_URL`         | `frontend/.env` | Unchanged                      |

---

## Git Checkpoint Log (Week 2)

| SHA (short) | Message                                                                             |
| ----------- | ----------------------------------------------------------------------------------- |
| `22f3515`   | feat(backend): llm service, context assembly, openai structured output              |
| `d2b0dd1`   | feat: sse streaming infrastructure, lift tasks state to App                         |
| `4b2a851`   | feat(backend): /project real implementation — llm, db writes, task_history          |
| `d88ecc8`   | feat(backend): /stuck two-stage diagnosis, session tokens, diagnosis_sessions write |
| `273bee0`   | feat(backend): /notify real scheduling, reminders db write                          |
| `368adbb`   | feat(backend): kanban column move — real db update + task_history append            |
| `145de96`   | feat(backend): /review persona selection, feedback, accept-tasks flow               |
| `5ef3dad`   | feat(frontend): project_id state, localStorage hydration, board reload on mount     |

---

## What Remains (Week 3 starting point)

| Item                                        | Priority | Notes                                                                                             |
| ------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------- |
| **Persona picker UI** in `/review` flow     | Should   | Currently uses first persona or `persona_id` if passed; frontend needs a pick-list dialog (NFR-7) |
| **`/review` accept-tasks with real titles** | Should   | `acceptTasks` currently uses placeholder titles; frontend should pass `suggested_tasks[]` in body |
| **Reminder delivery UX**                    | Could    | MVP delivers to console + DB status; add a toast/notification in UI for demo                      |
| **LLM token monitoring**                    | Risk     | `/project` + `/review` are the expensive calls; watch usage during demo rehearsals                |
| **Demo project seeding**                    | Could    | Pre-seed realistic `task_history` for pattern-tracking demo                                       |
| **Error state polish**                      | Should   | SSE error events surface as plain chat messages; Week 3 should style them distinctly              |
| **render.yaml OPENAI_API_KEY**              | Must     | `render.yaml` still references old `LLM_API_KEY` name — update before next deploy                 |

---

## Key Architectural Rules (unchanged — do not break)

1. **Every command reads from and writes to Supabase** — no isolated state (PRD Section 7).
2. **All prompt templates in `prompts.constants.ts`** — never inline (SRS NFR-14).
3. **`task_history` is append-only** — no UPDATE or DELETE ever.
4. **Secrets never committed** — `.env` locally, Render dashboard in production.
5. **One NestJS module per command** — do not merge (SRS NFR-13).
6. **All LLM calls go through `LlmService.chat()`** — never call OpenAI directly from a feature service.
