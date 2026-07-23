# FlowState AI — Current State (Week 3 - Chat Persistence & Projects Management)

> **Last updated:** Week 3 sprint  
> **Branch:** `main` — no uncommitted changes  
> **Builds:** backend `nest build` ✅ · frontend `tsc -b && vite build` ✅ · LlmService tests 5/5 ✅  
> **Purpose:** Reference document for Bob. Read this before making any changes.

---

## Repository Layout

```
flowstate-ai/                        ← npm workspaces root
├── agents/                          ← PRD, SRS, week plans, this file
├── backend/
│   └── src/
│       ├── app.module.ts            ← Root module — registers all global + feature modules
│       ├── main.ts                  ← Bootstrap: CORS (localhost + FRONTEND_URL), /health, port
│       ├── llm/
│       │   ├── llm.service.ts       ← GPT-4o chat() — structured output, retry, LlmError
│       │   ├── llm.service.spec.ts  ← 5 Jest specs (all passing)
│       │   └── llm.module.ts        ← @Global()
│       ├── context/
│       │   ├── context.service.ts   ← getProjectContext() + formatContextForPrompt()
│       │   └── context.module.ts    ← @Global()
│       ├── shared/
│       │   ├── sse.types.ts         ← SseEvent<T> — thinking | result | error
│       │   └── sse.util.ts          ← sseWrap(thinkingMsg, handler) → Observable<MessageEvent>
│       ├── supabase/
│       │   ├── supabase.service.ts  ← createClient() from env; .db getter
│       │   └── supabase.module.ts   ← @Global()
│       ├── prompts/
│       │   └── prompts.constants.ts ← PROJECT_, STUCK_STAGE1_, STUCK_STAGE2_, REVIEW_ prompts
│       ├── project/                 ← POST /api/project (SSE)
│       ├── stuck/                   ← POST /api/stuck (SSE) + POST /api/stuck/respond
│       ├── review/                  ← GET /api/personas · POST /api/review (SSE) · POST /api/review/:id/accept-tasks
│       ├── notify/                  ← POST /api/notify
│       └── kanban/                  ← GET /api/projects/:id · PATCH /api/tasks/:id/column
└── frontend/
    └── src/
        ├── App.tsx                  ← projectId + tasks state root; localStorage hydration on mount
        ├── api/
        │   ├── client.ts            ← axios instance; baseURL from VITE_API_BASE_URL
        │   ├── commands.ts          ← apiStuckRespond, apiInvokeReview, apiScheduleNotify,
        │   │                           apiMoveColumn, apiGetProject, apiGetPersonas
        │   ├── types.ts             ← ProjectResponse, StuckStage1/2Response, ReviewResponse,
        │   │                           NotifyResponse, Task, ProjectStateResponse, PersonasResponse
        │   ├── streamCommand.ts     ← fetch + ReadableStream SSE consumer for POST endpoints
        │   └── sse.types.ts         ← SseEvent mirror (kept in sync with backend)
        └── components/
            ├── layout/AppLayout.tsx ← Two-panel flex; passes projectId/tasks/callbacks to children
            ├── chat/ChatPanel.tsx   ← SSE dispatch; quick-reply buttons; /stuck two-stage UX
            └── kanban/
                ├── KanbanBoard.tsx  ← Controlled (tasks prop); DragDropContext; optimistic updates
                ├── KanbanColumn.tsx ← Droppable + Draggable wrappers; drag-over highlight
                └── TaskCard.tsx     ← title, description, created_by_command badge
```

---

## Tech Stack

| Layer    | Technology                             | Version             |
| -------- | -------------------------------------- | ------------------- |
| Frontend | React                                  | 19.2.7              |
| Frontend | Vite                                   | 8.1.x               |
| Frontend | TypeScript                             | ~6.0.2              |
| Frontend | Tailwind CSS                           | 4.3.x (Vite plugin) |
| Frontend | `@hello-pangea/dnd`                    | 18.0.1              |
| Frontend | axios                                  | 1.7.x               |
| Backend  | NestJS                                 | 11.x                |
| Backend  | TypeScript                             | 5.7.x               |
| Backend  | `openai`                               | 6.48.x              |
| Backend  | `@supabase/supabase-js`                | 2.110.x             |
| Backend  | `@nestjs/config`                       | 4.0.x               |
| Backend  | rxjs                                   | 7.8.x               |
| Database | Supabase (Postgres, hosted)            | —                   |
| Hosting  | Render (backend web + frontend static) | —                   |

---

## Backend — Full Endpoint Inventory

All endpoints are **real** — no stubs remain.

| Method       | Path                           | Controller / Service                         | Behaviour                                                                                                              |
| ------------ | ------------------------------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `POST` (SSE) | `/api/project`                 | ProjectController → ProjectService.invoke    | Creates `projects` row if no `project_id`; LLM task breakdown; streams `thinking → result`                             |
| `POST` (SSE) | `/api/stuck`                   | StuckController → StuckService.stage1        | LLM diagnostic questions; stores Stage 1 session in-memory (10-min TTL); streams result                                |
| `POST`       | `/api/stuck/respond`           | StuckController → StuckService.stage2        | Retrieves session token; LLM classifies block_type; validates enum; inserts `diagnosis_sessions`; returns response     |
| `POST` (SSE) | `/api/review`                  | ReviewController → ReviewService.invoke      | Fetches persona (by ID or first); LLM feedback with persona framing; inserts `review_sessions`; streams result         |
| `GET`        | `/api/personas`                | ReviewController → ReviewService.getPersonas | Reads `personas` table; returns `{ personas: [{id, name, description}] }`                                              |
| `POST`       | `/api/review/:id/accept-tasks` | ReviewController → ReviewService.acceptTasks | Inserts accepted tasks into `tasks` + `task_history`; updates `review_sessions.generated_task_ids`                     |
| `POST`       | `/api/notify`                  | NotifyController → NotifyService.schedule    | Validates task exists + time is future; inserts `reminders`; `setTimeout` fires delivery update                        |
| `GET`        | `/api/projects`                | KanbanController → KanbanService.getProjects | Real Supabase query: fetch all projects for the logged in user                                                         |
| `GET`        | `/api/projects/:id`            | KanbanController → KanbanService.getProject  | Real Supabase query: `projects` + `tasks` by project_id                                                                |
| `DELETE`     | `/api/projects/:id`            | KanbanController → KanbanService.deleteProj  | Real Supabase query: Deletes project, cascades to chat_messages, tasks, task_history                                   |
| `PATCH`      | `/api/tasks/:id/column`        | KanbanController → KanbanService.moveColumn  | Reads `from_column`; updates `tasks.column`; appends `task_history` row (append-only)                                  |
| `GET`        | `/api/chat`                    | ChatController → ChatService.getHistory      | Fetches chat history from `chat_messages` for a given `project_id` or `null` for unassigned                            |
| `DELETE`     | `/api/chat`                    | ChatController → ChatService.clearHistory    | Deletes chat history from `chat_messages` for a given `project_id` or `null`                                           |
| `POST` (SSE) | `/api/chat`                    | ChatController → ChatService.processMessage  | Processes intent, reads/writes to `chat_messages` for memory, delegates to specialized services (Project/Stuck/Review) |
| `GET`        | `/health`                      | main.ts inline                               | `{ status: "ok" }` — used by Render health check                                                                       |

### Global DI Modules

| Module           | Exports                                                                        | Notes                                                                    |
| ---------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `SupabaseModule` | `SupabaseService.db`                                                           | Reads `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`                       |
| `LlmModule`      | `LlmService.chat(systemPrompt, userMessage, schemaName, schema)`               | GPT-4o, strict `json_schema` mode, 1 retry, throws `LlmError`            |
| `ContextModule`  | `ContextService.getProjectContext(projectId)` + `.formatContextForPrompt(ctx)` | Pulls tasks, task_history (last 50), diagnosis_sessions, review_sessions |

### SSE wrapper

`sseWrap(thinkingMessage, asyncHandler)` in [`backend/src/shared/sse.util.ts`](../backend/src/shared/sse.util.ts):

- Immediately emits `{ type: 'thinking', payload: { message } }`
- Emits `{ type: 'result', payload: <handler return> }` on success
- Catches any error (including `LlmError`) and emits `{ type: 'error', payload: { message } }`

### Known limitation in `acceptTasks`

`ReviewService.acceptTasks` currently inserts placeholder titles (`Review task N`) rather than the actual suggested task titles from the LLM response. The `suggested_tasks` array is not passed through from the frontend yet — this is the first item on the Week 3 list.

---

## Frontend — State & Component Wiring

### Root state (`App.tsx`)

| State       | Type             | Persistence                            | Source                                                           |
| ----------- | ---------------- | -------------------------------------- | ---------------------------------------------------------------- |
| `projectId` | `string \| null` | `localStorage('flowstate_project_id')` | Set by `handleProjectCreated(id)` after first `/project` result  |
| `tasks`     | `Task[]`         | In-memory (hydrated from DB on mount)  | Set by `/project` SSE result or `GET /api/projects/:id` on mount |

**On mount:** reads `localStorage` → if `projectId` exists, calls `apiGetProject(id)` → sets `tasks`. Clears stale ID on 404.

**`handleNewProject()`:** clears `localStorage`, resets `projectId → null`, resets `tasks → []`.

### `ChatPanel.tsx` — command dispatch

| Command           | Transport                         | Side effects                                                              |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------- |
| `/project <idea>` | SSE via `streamCommand`           | On result: `onProjectCreated(project_id)`, `onTasksChange(tasks)`         |
| `/stuck`          | SSE via `streamCommand`           | Stage 1 result renders quick-reply buttons + stores `session_token`       |
| Quick-reply tap   | `POST /api/stuck/respond` (axios) | Clears buttons; appends Stage 2 block_type + response to chat             |
| `/review <work>`  | SSE via `streamCommand`           | Shows feedback + suggested task titles in chat (no accept flow in UI yet) |
| `/notify <time>`  | `POST /api/notify` (axios)        | Shows confirmation with scheduled_time + delivery_status                  |
| Delete Project    | `DELETE /api/projects/:id`        | Prompts confirmation, deletes project, resets state                       |
| Clear Chat        | `DELETE /api/chat`                | Prompts confirmation, deletes chat history, resets messages array         |

**Guards:** commands other than `/project` are blocked with a prompt if `projectId` is null. Non-command input shows a help hint. Chat messages are persisted to DB.

### `KanbanBoard.tsx`

- **Controlled** — `tasks: Task[]` + `onTasksChange: (tasks: Task[]) => void` props (no local `useState`)
- Drag-and-drop: optimistic column update → `PATCH /api/tasks/:id/column` → revert on failure
- Shows live task count in header; empty-state prompt when no tasks

---

## Database — Write Map

| Operation                         | Table written            | Notes                                                                       |
| --------------------------------- | ------------------------ | --------------------------------------------------------------------------- |
| `/project` creates project        | `projects`               | `user_id = 00000000-…-0001` (demo seed user)                                |
| `/project` creates tasks          | `tasks`                  | `column='todo'`, `created_by_command='project'`                             |
| `/project` logs initial placement | `task_history`           | `from_column=null`, `to_column='todo'`                                      |
| `/stuck/respond`                  | `diagnosis_sessions`     | `questions_asked`, `answers`, `block_type`, `response_given`                |
| `/review`                         | `review_sessions`        | `persona_id`, `feedback`, `generated_task_ids=[]` initially                 |
| `/review/:id/accept-tasks`        | `tasks` + `task_history` | `created_by_command='review'`; updates `review_sessions.generated_task_ids` |
| `/notify`                         | `reminders`              | `delivery_status='pending'` → `'delivered'` on setTimeout fire              |
| `PATCH /tasks/:id/column`         | `tasks` + `task_history` | `task_history` is append-only — never updated or deleted                    |
| Any Chat interaction              | `chat_messages`          | Persistent chat memory per project / globally                               |
| `DELETE /projects/:id`            | `projects`               | Cascades to `chat_messages`, `tasks`, etc.                                  |

Schema updated in Week 3. Tables: `users`, `projects`, `personas`, `tasks`, `task_history`, `diagnosis_sessions`, `review_sessions`, `reminders`, `chat_messages`.

---

## Environment Variables

| Variable                    | Location        | Notes                                                |
| --------------------------- | --------------- | ---------------------------------------------------- |
| `OPENAI_API_KEY`            | `backend/.env`  | **Was `LLM_API_KEY` in Week 1** — renamed            |
| `SUPABASE_URL`              | `backend/.env`  | Supabase project URL                                 |
| `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env`  | Never committed                                      |
| `PORT`                      | `backend/.env`  | Defaults to 3000                                     |
| `FRONTEND_URL`              | `backend/.env`  | Render frontend URL for CORS; empty string = ignored |
| `VITE_API_BASE_URL`         | `frontend/.env` | Defaults to `http://localhost:3000`                  |

> ⚠️ **`render.yaml` still has `LLM_API_KEY`** — must be updated to `OPENAI_API_KEY` before next Render deploy.

---

## Git Log (Week 3 commits)

```
xxxxxxx  feat: chat history persistence to DB, clear chat UI, delete project cascade, and intent classification
c407b81  docs: update current_state.md for end of week 2
5ef3dad  feat(frontend): project_id state, localStorage hydration, board reload on mount
145de96  feat(backend): /review persona selection, feedback, accept-tasks flow
368adbb  feat(backend): kanban column move — real db update + task_history append
273bee0  feat(backend): /notify real scheduling, reminders db write
d88ecc8  feat(backend): /stuck two-stage diagnosis, session tokens, diagnosis_sessions write
4b2a851  feat(backend): /project real implementation — llm, db writes, task_history
d2b0dd1  feat: sse streaming infrastructure, lift tasks state to App
22f3515  feat(backend): llm service, context assembly, openai structured output
```

---

## What Remains for Week 3

| Item                                   | Priority  | Detail                                                                                |
| -------------------------------------- | --------- | ------------------------------------------------------------------------------------- |
| **`render.yaml` `OPENAI_API_KEY`**     | 🔴 Must   | Still says `LLM_API_KEY` — breaks next Render deploy                                  |
| **`/review` accept-tasks real titles** | 🟠 Should | `acceptTasks` uses placeholder titles; frontend must pass `suggested_tasks[]` in body |
| **Persona picker UI**                  | 🟠 Should | `/review` currently falls back to first persona; need pick-list dialog (SRS NFR-7)    |
| **Error state styling**                | 🟠 Should | SSE errors surface as plain chat text — no visual distinction from normal messages    |
| **Reminder delivery UX**               | 🟡 Could  | MVP logs to console + DB; add a toast/banner in UI for demo day                       |
| **Demo project seeding**               | 🟡 Could  | Pre-seed `task_history` with realistic data for pattern-tracking demo pitch           |
| **LLM token monitoring**               | ⚠️ Risk   | `/project` + `/review` are expensive; measure cost during first real runs             |

---

## Architectural Rules (immutable — never break)

1. **Every command reads from and writes to Supabase** — no command may hold its own isolated state (PRD Section 7 guardrail).
2. **All LLM prompt templates live only in `prompts.constants.ts`** — never inline in service code (SRS NFR-14).
3. **`task_history` is append-only** — no `UPDATE` or `DELETE` against this table, ever.
4. **All LLM calls go through `LlmService.chat()`** — no feature service calls OpenAI directly.
5. **One NestJS module per command** — do not merge handlers across modules (SRS NFR-13).
6. **Secrets never committed** — `.env` locally, Render dashboard in production.
