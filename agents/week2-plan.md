# FlowState AI — Week 2 Plan

**Goal:** Ship a fully working backend + wired frontend. By end of week:
every slash command calls the real OpenAI GPT-4o API, reads/writes Supabase,
and the chat + kanban board share live state via SSE streaming.
No more stubs — the demo loop `/project → /stuck → /review → /notify` runs end-to-end.

**Locked decisions (from Week 1 open items):**

- **LLM provider:** OpenAI GPT-4o (`npm: openai`)
- **Real-time updates:** Server-Sent Events (SSE) — backend streams per-command progress; frontend consumes the stream and updates both chat and kanban simultaneously

**Scope boundary:** No new features. Every task below closes a Week 1 gap or
implements a Must/Should from SRS Section 10. Pattern-tracking, cross-project memory,
and `/similar` are explicitly out of scope this week.

---

## Sub-Task 1 — LLM service + shared context assembly

**Status:** [ ] pending

**Intent**
Install the OpenAI SDK and build a single, reusable `LlmService` that all command
handlers will call. This keeps the raw API interaction — model choice, retry logic,
JSON schema enforcement, validation — in one place so no handler ever talks to
OpenAI directly. Also build the `ContextService` that every command uses to pull
project state from Supabase before constructing a prompt (SRS Section 5.2 / FR-26).

**Expected Outcomes**

- `npm: openai` installed in `/backend`.
- `LlmService` in `src/llm/llm.module.ts` + `llm.service.ts`:
  - `chat(systemPrompt: string, userMessage: string, responseSchema: object): Promise<unknown>` method.
  - Uses `OPENAI_API_KEY` from `ConfigService`.
  - Model: `gpt-4o`, `response_format: { type: "json_schema", json_schema: ... }` for structured output.
  - Validates response against provided schema.
  - Retries **once** on malformed/invalid JSON (FR-29, FR-30) with a schema-reminder addendum.
  - Throws a typed `LlmError` after two failures (caught by command handlers, not leaked raw).
- `ContextService` in `src/context/context.module.ts` + `context.service.ts`:
  - `getProjectContext(projectId: string)` — returns tasks, task_history (last 50 entries), diagnosis_sessions, review_sessions for a project.
  - `formatContextForPrompt(ctx)` — serialises the context object into a compact string for injection into user message.
- Both modules exported globally (or imported where needed).
- Unit-testable: `LlmService` mockable via a Jest spy on the openai client.
- `LLM_API_KEY` renamed to `OPENAI_API_KEY` in `backend/.env.example`.

**Todo List**

1. `npm install openai` in `/backend`.
2. Create `src/llm/` — `llm.service.ts`, `llm.module.ts`.
3. Implement `chat()` with structured-output support (`json_schema` response format), single retry, `LlmError` throw.
4. Create `src/context/` — `context.service.ts`, `context.module.ts`.
5. Implement `getProjectContext()` using `SupabaseService.db` — query `tasks`, `task_history`, `diagnosis_sessions`, `review_sessions` by `project_id`.
6. Implement `formatContextForPrompt()` — compact JSON serialisation capped at reasonable token length.
7. Register both modules in `AppModule`.
8. Update `backend/.env.example`: rename `LLM_API_KEY` → `OPENAI_API_KEY`.
9. Write a basic Jest spec for `LlmService` retry logic (mock the openai client).

**Relevant Context**

- SRS Sections 5.1, 5.2, 5.5 — prompt architecture, context assembly rules, validation/retry strategy.
- NFR-8: LLM failures must surface a clear error, not a silent hang.
- All four command handlers depend on this sub-task — nothing else in Week 2 can start until it is done.

**🔖 Git Checkpoint**
`feat(backend): llm service, context assembly, openai structured output`

---

## Sub-Task 2 — SSE streaming infrastructure

**Status:** [ ] pending

**Intent**
Build the server-sent-events plumbing that all command handlers will use to stream
progress back to the frontend. The frontend will consume this stream to update both
the chat panel and the kanban board in real time without a page reload (SRS NFR-3,
SRS Section 3.4). This is the core "wiring" that replaces stub JSON returns.

**Expected Outcomes**

- NestJS backend can emit SSE events from any command handler using `@Sse()` decorator and `Observable` / `Subject`.
- A standard `SseEvent` type is defined: `{ type: 'thinking' | 'result' | 'error', payload: unknown }`.
- Helper `sseStream(fn)` utility wraps an async command handler and emits:
  - `{ type: 'thinking', payload: { message: "string" } }` immediately (signals loading state to UI)
  - `{ type: 'result', payload: <command result> }` on success
  - `{ type: 'error', payload: { message: "string" } }` on any error (LlmError, DB error, validation error)
- Frontend `src/api/client.ts` gains a `streamCommand(endpoint, body, onEvent)` helper using native `EventSource` (or a fetch-based polyfill for POST streams).
- `ChatPanel.tsx` and `KanbanBoard.tsx` connect to shared state in `App.tsx` (state lifted up) — the SSE `result` event both appends a chat message AND updates the kanban task list.
- Existing `/api/project`, `/api/stuck`, `/api/review` controllers converted from `@Post()` to `@Sse()`.
  - `/api/notify` and `PATCH /api/tasks/:id/column` remain plain HTTP (no streaming needed).

**Todo List**

1. Add `rxjs` `Subject` / `Observable` streaming pattern to NestJS controllers — NestJS `@Sse()` returns `Observable<MessageEvent>`.
2. Define `SseEvent` type in `src/shared/sse.types.ts`.
3. Write `sseWrap(handler)` utility in `src/shared/sse.util.ts`.
4. Convert `ProjectController`, `StuckController`, `ReviewController` to `@Sse()` returning `Observable<MessageEvent>`.
5. In `App.tsx`, lift kanban task state up: `const [tasks, setTasks] = useState<Task[]>([])` — pass as prop to `KanbanBoard` and as `onTasksChange` callback to `ChatPanel`.
6. In `frontend/src/api/`, add `streamCommand.ts` — a POST-then-read-EventStream helper (use `fetch` + `ReadableStream` since `EventSource` doesn't support POST bodies).
7. Update `ChatPanel.tsx` to use `streamCommand` — on `result` event, call `onTasksChange` if the payload contains tasks.
8. Update `KanbanBoard.tsx` to accept `tasks` as a prop (already has `initialTasks` — switch to controlled prop).
9. Verify the `/health` endpoint still works (non-SSE, plain HTTP).

**Relevant Context**

- SRS NFR-3: board updates shall reflect state changes without requiring a manual page refresh.
- SRS Section 3.4: push mechanism (SSE) recommended over polling.
- `KanbanBoard` already has `initialTasks` prop and drag-and-drop wired — just needs to go controlled.

**🔖 Git Checkpoint**
`feat: sse streaming infrastructure, lift tasks state to App`

---

## Sub-Task 3 — `/project` command: real LLM + DB writes

**Status:** [ ] pending

**Intent**
Replace the `ProjectService` stub with the real implementation: LLM call → parse
tasks + gaps → write tasks to Supabase → write task_history rows → return via SSE.
This is the first end-to-end path through the stack and validates the whole pipeline.

**Expected Outcomes**

- `POST /api/project` (now `@Sse`) accepts `{ idea: string, branch: 'new' | 'existing', project_id?: string }`.
- If `project_id` is not provided, a new `project` row is created in Supabase with a generated name (derived from the idea, or "Untitled Project" fallback).
- Context assembled via `ContextService.getProjectContext()`.
- `PROJECT_SYSTEM_PROMPT` from `prompts.constants.ts` injected as system prompt.
- LLM returns structured JSON matching `/project` schema (SRS 5.4).
- Each task in `tasks[]` is inserted into Supabase `tasks` table with `column = 'todo'`, `created_by_command = 'project'`.
- Each inserted task gets a `task_history` row with `from_column = null`, `to_column = 'todo'`.
- `gaps[]` are returned in the SSE result payload but not persisted (they are advisory only).
- SSE result payload: `{ branch, tasks: Task[], gaps, project_id }` — frontend uses `project_id` for subsequent calls.
- Frontend: `project_id` is stored in `App.tsx` state and passed into all subsequent command calls.
- Validation: if LLM returns empty `tasks[]` for a new branch, it is treated as a validation failure and retried.

**Todo List**

1. Update `ProjectService` — remove stub, inject `LlmService`, `ContextService`, `SupabaseService`.
2. If no `project_id` in body: insert into `projects` table, return new `id`.
3. Call `ContextService.getProjectContext(project_id)` and `formatContextForPrompt()`.
4. Build user message: `Branch: {branch}\nIdea: {idea}\nContext: {context}`.
5. Call `LlmService.chat(PROJECT_SYSTEM_PROMPT, userMessage, projectSchema)`.
6. Insert tasks into `tasks` table; collect returned IDs.
7. Insert `task_history` rows (from_column: null, to_column: 'todo') for each new task.
8. Stream `{ type: 'result', payload: { branch, tasks, gaps, project_id } }` via SSE.
9. Frontend `ChatPanel`: on `/project` result, display task count + gap count in chat; call `onTasksChange(tasks)`.
10. Update `frontend/src/api/types.ts` `ProjectResponse` to include `project_id: string`.

**Relevant Context**

- FR-1 through FR-7 (SRS Section 4.1).
- FR-24: every task column placement must be logged to `task_history`.
- FR-26, FR-27: read from and write to Supabase — no local-only state.

**🔖 Git Checkpoint**
`feat(backend): /project real implementation — llm, db writes, task_history`

---

## Sub-Task 4 — `/stuck` command: two-stage diagnosis

**Status:** [ ] pending

**Intent**
Implement the two-stage `/stuck` flow: Stage 1 asks diagnostic questions (LLM call),
Stage 2 receives user answers and returns a targeted response (second LLM call) +
persists a `diagnosis_session` row. The frontend must support collecting answers
between the two stages.

**Expected Outcomes**

- Stage 1: `POST /api/stuck` (SSE) accepts `{ project_id: string, task_id?: string }`.
  - Assembles context (task history + prior diagnosis sessions for this project).
  - Calls LLM with `STUCK_STAGE1_SYSTEM_PROMPT` → returns `{ diagnostic_questions: string[] }`.
  - SSE result payload: `{ stage: 1, diagnostic_questions: string[], session_token: string }`.
  - `session_token` is a short-lived in-memory token (UUID, stored in a `Map` in `StuckService`) that holds Stage 1 state (project_id, task_id, questions_asked) until Stage 2 arrives. TTL: 10 minutes.
- Stage 2: `POST /api/stuck/respond` (plain HTTP, not SSE) accepts `{ session_token: string, answers: string[] }`.
  - Retrieves Stage 1 state from the token map.
  - Calls LLM with `STUCK_STAGE2_SYSTEM_PROMPT` (substituting `{BLOCK_TYPE}` and `{ANSWERS}`) → returns `{ block_type, response }`.
  - Validates `block_type` is one of the four allowed values (FR-29).
  - Inserts `diagnosis_sessions` row with `questions_asked`, `answers`, `block_type`, `response_given`.
  - Returns `{ block_type, response, session_id }`.
- Frontend:
  - Stage 1 result: ChatPanel appends the diagnostic questions. Questions are rendered as **quick-reply buttons** (SRS NFR-6) — user taps one or types a free answer.
  - Stage 2: on answer submit, calls `POST /api/stuck/respond`, appends the typed response to chat.

**Todo List**

1. Update `StuckController` — add `@Sse() @Post()` for Stage 1 and `@Post('respond')` for Stage 2.
2. `StuckService.stage1(body)` — context assembly, LLM call, session_token map write.
3. `StuckService.stage2(body)` — token map read, LLM call, validate block_type, insert `diagnosis_sessions`.
4. Add session token `Map` with 10-minute TTL cleanup (use `setTimeout` per token).
5. Frontend `ChatPanel`: detect Stage 1 result, render questions as quick-reply buttons.
6. On quick-reply selection (or typed answer), auto-submit Stage 2 call.
7. Update `frontend/src/api/types.ts` with `StuckStage1Response`, `StuckStage2Response`.
8. Add `apiStuckRespond(body)` to `commands.ts`.

**Relevant Context**

- FR-8 through FR-13 (SRS Section 4.2).
- NFR-6: diagnostic questions as quick-select options.
- SRS 5.6: block_type taxonomy — exactly these four values, no others.
- `StuckStage2Response` type already defined in `types.ts` — update to match final schema.

**🔖 Git Checkpoint**
`feat(backend): /stuck two-stage diagnosis, session tokens, diagnosis_sessions write`

---

## Sub-Task 5 — `/review` command: persona selection + feedback + task creation

**Status:** [ ] pending

**Intent**
Implement `/review`: fetch personas from Supabase, let the user select one, generate
LLM feedback, allow converting suggested tasks to the board, persist a `review_session`.

**Expected Outcomes**

- `GET /api/personas` — new plain HTTP endpoint on `ReviewController` (or a new `PersonasController`). Returns `{ personas: { id, name, description }[] }` from Supabase `personas` table.
- `POST /api/review` (SSE) accepts `{ project_id: string, persona_id: string, work: string }`.
  - Fetches persona row by `persona_id` to get `prompt_framing`.
  - Assembles context (prior review sessions for project — to avoid repeating feedback).
  - Calls LLM with `REVIEW_SYSTEM_PROMPT` (substituting `{PERSONA_NAME}`, `{PERSONA_DESCRIPTION}`) + appends `persona.prompt_framing` as additional instruction.
  - Returns `{ persona, feedback, suggested_tasks: { title, description }[] }`.
  - Inserts `review_sessions` row (`project_id`, `persona_id`, `feedback`, `generated_task_ids: []` initially).
  - SSE result payload: `{ review_session_id, persona, feedback, suggested_tasks }`.
- `POST /api/review/:session_id/accept-tasks` — plain HTTP. Accepts `{ task_indices: number[] }` (which suggested tasks the user wants). Inserts those tasks into `tasks` table (`created_by_command = 'review'`), updates `review_sessions.generated_task_ids`, writes `task_history` rows. Returns `{ tasks: Task[] }`.
- Frontend:
  - On `/review`, first prompt persona selection as a pick-list (SRS NFR-7) — fetched from `GET /api/personas`.
  - Then prompt for work-in-progress text.
  - On result, render feedback in chat + list suggested tasks with "Add to board" checkboxes.
  - On confirm, call `POST /api/review/:session_id/accept-tasks`, then call `onTasksChange` to update the kanban.

**Todo List**

1. Add `GET /api/personas` endpoint.
2. Update `ReviewService.invoke()` — inject `LlmService`, `ContextService`, `SupabaseService`.
3. Fetch persona by ID; build substituted system prompt.
4. Call LLM, validate against review schema.
5. Insert `review_sessions` row.
6. Add `POST /api/review/:session_id/accept-tasks` endpoint + service method.
7. In accept-tasks: insert tasks + task_history, update `review_sessions.generated_task_ids`.
8. Frontend: add `PersonaSelector` component (simple list, not free text — NFR-7).
9. Frontend: render `suggested_tasks` with "Add to board" toggle checkboxes.
10. On confirm, call accept-tasks, merge new tasks into `App.tsx` state.

**Relevant Context**

- FR-14 through FR-17 (SRS Section 4.3).
- NFR-7: persona selection must be a pick-list, not free text.
- FR-16: feedback → task conversion must happen without leaving the chat flow.
- Personas are already seeded in Supabase (002_seed.sql).

**🔖 Git Checkpoint**
`feat(backend): /review persona selection, feedback, accept-tasks flow`

---

## Sub-Task 6 — `/notify` command: real scheduling + DB write

**Status:** [ ] pending

**Intent**
Replace the `NotifyService` stub with real logic: validate the scheduled time,
insert a `reminders` row, and set up a Node.js `setTimeout`-based in-process
scheduler for demo-day use. (A production-grade job queue is out of scope for MVP.)

**Expected Outcomes**

- `POST /api/notify` (plain HTTP) accepts `{ task_id: string, scheduled_time: string (ISO 8601) }`.
- Validates `task_id` exists in Supabase (returns 404 if not found).
- Validates `scheduled_time` is in the future (returns 400 if in the past — SRS Section 9).
- Inserts `reminders` row with `delivery_status = 'pending'`.
- Schedules an in-process `setTimeout` for `(scheduled_time - now)` ms.
- When the timeout fires: logs to console + updates `reminders.delivery_status = 'delivered'`. (No push notification in MVP — the "delivery" for demo is a console log + status update.)
- If `setTimeout` throws (process restart, etc.): the `reminders` row stays `pending` — this is acceptable for MVP and is queryable (NFR-10 satisfied via DB status field).
- Returns `{ reminder_id, scheduled_time, delivery_status: 'pending' }`.
- Frontend: display confirmation in chat — "⏰ Reminder set for {time}". No further UX change needed.

**Todo List**

1. Update `NotifyService` — inject `SupabaseService`.
2. Validate `task_id` exists: `db.from('tasks').select('id').eq('id', task_id).single()`.
3. Validate `scheduled_time > new Date()`.
4. Insert `reminders` row.
5. Schedule `setTimeout` — on fire: `db.from('reminders').update({ delivery_status: 'delivered' }).eq('id', reminder_id)`.
6. Return response.
7. Update frontend `ChatPanel` to display a friendly confirmation string.

**Relevant Context**

- FR-18 through FR-21 (SRS Section 4.4).
- SRS Section 9: past-scheduled-time must be rejected client-side (we do it server-side as well for safety).
- NFR-10: failed delivery must be detectable/loggable — DB status field satisfies this.
- No LLM call needed for `/notify`.

**🔖 Git Checkpoint**
`feat(backend): /notify real scheduling, reminders db write`

---

## Sub-Task 7 — Kanban `PATCH /tasks/:id/column`: real task_history writes

**Status:** [ ] pending

**Intent**
The drag-and-drop already calls `PATCH /api/tasks/:id/column` and does an optimistic
update. The stub returns the column back but writes nothing to DB. This sub-task
wires the real DB update + the mandatory `task_history` append (FR-24).

**Expected Outcomes**

- `PATCH /api/tasks/:id/column` accepts `{ column: 'todo' | 'in_progress' | 'stuck' | 'done' }`.
- Validates `column` is one of the four allowed values (returns 400 otherwise).
- Reads the task's current `column` from `tasks` table (needed for `from_column`).
- Updates `tasks.column` to the new value.
- Appends a `task_history` row: `{ task_id, from_column: <old>, to_column: <new>, changed_at: now() }`.
- Returns `{ task_id, column }`.
- `GET /api/projects/:id` — replace stub with real Supabase query: return `{ id, name, tasks: Task[], sessions: [] }` (sessions array populated in a later pass if needed).

**Todo List**

1. Update `KanbanService.moveColumn()` — inject `SupabaseService`.
2. Fetch current task column: `db.from('tasks').select('column').eq('id', id).single()`.
3. Update task column.
4. Insert `task_history` row.
5. Update `KanbanService.getProject()` — real Supabase query for tasks by `project_id`.
6. On page load / project switch, frontend calls `GET /api/projects/:id` to hydrate board state.

**Relevant Context**

- FR-24 (SRS Section 4.5): every column change must be logged. Append-only — no delete/update on `task_history`.
- FR-25: board changes must reflect in UI without manual refresh — optimistic update already handles this on the frontend.

**🔖 Git Checkpoint**
`feat(backend): kanban column move — real db update + task_history append`

---

## Sub-Task 8 — Project hydration on load + project_id state management

**Status:** [ ] pending

**Intent**
Right now the frontend has no concept of a persistent `project_id`. After Week 2,
every command needs one. This sub-task wires the project lifecycle: first `/project`
call creates a project and stores the ID in `App.tsx` state; subsequent commands
send it. On page reload the board re-hydrates from `GET /api/projects/:id` using a
`localStorage`-persisted `project_id`.

**Expected Outcomes**

- `App.tsx` holds `projectId: string | null` state.
- First `/project` response sets `projectId` (from `payload.project_id`) and stores it in `localStorage('flowstate_project_id')`.
- On mount, `App.tsx` reads `localStorage` and if a `project_id` exists, calls `GET /api/projects/:id` to hydrate `tasks` state (so board persists across page reloads).
- All command calls from `ChatPanel` receive `project_id` as a prop and include it in the request body.
- If `project_id` is null and a command other than `/project` is invoked, `ChatPanel` prompts: "Run `/project` first to start a project."
- "New project" flow: a button in `ChatPanel` header clears `localStorage` and resets `projectId` to null.

**Todo List**

1. Add `projectId` state + `tasks` state to `App.tsx`; pass as props to both panels.
2. On mount: read `localStorage('flowstate_project_id')` — if set, call `apiGetProject(id)`, set `tasks`.
3. `ChatPanel` accepts `projectId`, `onProjectCreated(id)`, `tasks`, `onTasksChange` props.
4. Pass `project_id` in all command API call bodies.
5. Add "New project" / "Clear" button to chat panel header.
6. Add `apiGetProject` call on mount to `App.tsx`.

**Relevant Context**

- FR-26: all commands read from shared project state — they need a `project_id` to do so.
- SRS 2.6: MVP assumes single demo user/session; `localStorage` is the correct persistence scope.

**🔖 Git Checkpoint**
`feat(frontend): project_id state, localStorage hydration, board reload on mount`

---

## Git Checkpoint Summary

| Checkpoint                                                               | Suggested branch     | When             |
| ------------------------------------------------------------------------ | -------------------- | ---------------- |
| `feat(backend): llm service, context assembly, openai structured output` | `feat/llm-service`   | After Sub-Task 1 |
| `feat: sse streaming infrastructure, lift tasks state to App`            | `feat/sse-streaming` | After Sub-Task 2 |
| `feat(backend): /project real implementation`                            | `feat/project-impl`  | After Sub-Task 3 |
| `feat(backend): /stuck two-stage diagnosis`                              | `feat/stuck-impl`    | After Sub-Task 4 |
| `feat(backend): /review persona selection + feedback`                    | `feat/review-impl`   | After Sub-Task 5 |
| `feat(backend): /notify real scheduling`                                 | `feat/notify-impl`   | After Sub-Task 6 |
| `feat(backend): kanban column move + task_history`                       | `feat/kanban-impl`   | After Sub-Task 7 |
| `feat(frontend): project_id state + board hydration`                     | `feat/project-state` | After Sub-Task 8 |

---

## Dependency Order

Sub-tasks **must** be completed in this order. Sub-tasks 3–7 can be parallelised across team members only **after** Sub-tasks 1 and 2 are merged.

```
Sub-Task 1 (LLM + Context)
  └─► Sub-Task 2 (SSE infrastructure)
        └─► Sub-Task 3 (/project)  ──► Sub-Task 8 (project_id state)
            Sub-Task 4 (/stuck)
            Sub-Task 5 (/review)
            Sub-Task 6 (/notify)
            Sub-Task 7 (kanban PATCH)
```

---

## Open Items (must be resolved before Week 3)

| Item                 | Notes                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| Reminder delivery UX | MVP delivers to console + DB status. Week 3 may add a toast/notification in the UI                      |
| LLM token budget     | Monitor usage during Week 2 — `/project` + `/review` are the expensive calls                            |
| Demo project seeding | If pattern-tracking is wanted for the demo, fake `task_history` data needs to be seeded before demo day |
| Error UI polish      | Week 2 errors surface as chat messages; Week 3 should review error states for demo-readiness            |
