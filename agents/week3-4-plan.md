# FlowState AI — Week 3–4 Plan

**Goal:** Fix all known bugs, and ship two new UI features (bell notifications window + settings menu) that round out the demo experience.

**Scope boundary:** Every task below is either a bug fix against an identified regression, or one of the two new features explicitly requested. No spec-expansion.

**Inputs (from current_state.md):** All backend endpoints are real; builds pass; the `/project → /stuck → /review → /notify` demo loop runs end-to-end. Bugs identified below are regressions or gaps surfaced after Week 2 integration.

---

## Bug Inventory

| # | Bug | Root Cause (diagnosed) | Impact |
|---|-----|------------------------|--------|
| B1 | UI does not navigate to the project chat after creating a new project | `dispatchCommand('/project')` calls `window.dispatchEvent('projectCreated')` and sets `projectId` in state, but never calls `navigate('/board/:id')` — user stays on the chat page after accepting tasks | High — demo flow breaks |
| B2 | "Working on" dropdown does not immediately show the new project after creation | `ChatView` fetches `projects` once on mount; after `/project` accept, `fetchProjects()` is not re-called, so the dropdown stays stale | High — confusing UX |
| B3 | "Sort by Manual" — new tasks go to the bottom and order resets on reload | `createTask` in `TasksService` inserts with no `position` value; Supabase assigns `null`; on reload `getProject` orders by `position asc` so nulls sort last. Drag-and-drop `position` updates are only optimistic on the client; they are not persisted to DB on reorder (only persisted on column change via `PATCH /tasks/:id/column`). | Medium — broken manual sort |
| B4 | `/stuck` cannot read the Kanban board | `ContextService.formatContextForPrompt()` serialises `tasks`, `task_history`, `diagnosis_sessions`, and `review_sessions` — but never passes the current board column layout in a human-readable way. The STUCK prompt also does not explicitly ask the model to refer to the board. | Medium — diagnosis is context-blind |
| B5 | `/notify` doesn't work | `ChatView.dispatchCommand('/notify')` passes `task_id: projectId` (the **project** ID, not a task ID). `NotifyService.schedule()` then does `db.from('tasks').eq('id', taskId)` — which returns 404 because a project ID is not a task ID. | High — feature fully broken |

---

## New Features

| # | Feature | Description |
|---|---------|-------------|
| F1 | Bell icon + notification window | Sidebar bell icon with unread badge; clicking opens a notification panel listing delivered/pending reminders for the active project |
| F2 | Settings menu | Settings modal/page reachable from the Sidebar "Settings" button; for MVP: display user email, logout button, and a toggle for dark/light mode (or a placeholder for future settings) |

---

## Sub-Task 1 — Fix B1: Navigate to board after project creation

**Status:** [ ] pending

**Root Cause**
In [`frontend/src/views/ChatView.tsx`](../frontend/src/views/ChatView.tsx), `handleAcceptProjectTasks()` (line 512) calls `navigate('/board/:id')` only after a 1500ms delay, which is correct — but `dispatchCommand('/project')` (line 341) does NOT navigate at all after setting `projectId`. The chat view stays open. The user has no visual cue they should switch to the board.

Additionally, the freeform-chat path in `handleDirectCommand` (line 279–290) sets `projectId` and fires `projectCreated` but also never navigates to the board.

**Fix**
1. In `handleAcceptProjectTasks()`: after the 1500ms delay already in place, `navigate('/board/${projectId}')` — this is already done correctly.
2. In the SSE result handler inside `dispatchCommand('/project')` (line 340–345): do NOT navigate here because the user hasn't accepted tasks yet. No change needed here.
3. In `handleAcceptProjectTasks()` and `handleAcceptTasks()` — ensure `navigate` is called with the correct `projectId` after successful acceptance. Verify that `projectId` is not `null` before navigating.
4. In the freeform-chat path (`handleDirectCommand`, line 273–277): after setting `projectId`, also call `fetchProjects()` (Fix B2 below covers the dropdown; navigating here would interrupt the accept flow — do not auto-navigate from the freeform path).
5. Confirm: after accepting tasks (either path), the user lands on `/board/:projectId`. ✅

**Files to Change**
- `frontend/src/views/ChatView.tsx` — `handleAcceptProjectTasks`, `handleAcceptTasks`

**Todo List**
1. In `handleAcceptProjectTasks`: after `navigate`, ensure `projectId` is used, not a stale closure value.
2. In `handleAcceptTasks`: same — verify navigate targets the correct board.
3. Manual test: type a freeform project idea → accept tasks → should land on `/board/:id`.

**🔖 Git Checkpoint**
`fix(frontend): navigate to board after accepting project tasks`

---

## Sub-Task 2 — Fix B2: "Working on" list updates immediately after project creation

**Status:** [ ] pending

**Root Cause**
`ChatView` calls `fetchProjects()` on mount only (line 127–129). `Sidebar` does re-fetch on the `projectCreated` custom event — but `ChatView`'s own `<select>` dropdown (the "Working on" selector, line 551–570) binds to its own local `projects` state, which is never refreshed after creation.

**Fix**
1. In `ChatView`, after any code path that sets a new `projectId` (direct `/project` command result AND freeform chat result), call `fetchProjects()` to refresh the dropdown list.
2. Specifically: in `dispatchCommand('/project')` SSE result handler (line 341–345), add `fetchProjects()` after `setProjectId`.
3. In `handleDirectCommand` freeform path (line 273–277), add `fetchProjects()` after `setProjectId`.
4. Also call `fetchProjects()` inside `handleAcceptProjectTasks` on success (after the tasks are saved).

**Files to Change**
- `frontend/src/views/ChatView.tsx` — `dispatchCommand` (`/project` case), `handleDirectCommand`, `handleAcceptProjectTasks`

**Todo List**
1. Add `fetchProjects()` call after `setProjectId(data.project_id)` in the SSE result handler.
2. Add `fetchProjects()` call after `setProjectId` in freeform path.
3. Add `fetchProjects()` call in `handleAcceptProjectTasks` success branch.
4. Manual test: create a project → check "Working on" dropdown updates without page reload.

**🔖 Git Checkpoint**
`fix(frontend): refresh project list after new project is created`

---

## Sub-Task 3 — Fix B3: Manual sort — persist position, new tasks get correct position

**Status:** [ ] pending

**Root Cause (two sub-issues)**

**3a. New tasks get no position** — `TasksService.createTask()` inserts with no `position` field; Supabase stores `null`. On reload, `getProject()` orders by `position asc nulls last`, so all null-position tasks pile at the end.

**3b. Drag reorder is not persisted** — `KanbanBoard.tsx` reorders tasks optimistically in local state but only calls `PATCH /api/tasks/:id/column` (which only updates `column` and optionally `position`). Looking at `apiMoveColumn`, it does pass `position` — but `KanbanBoard` only calls `apiMoveColumn` when the column changes, not when reordering within the same column.

**Fix for 3a**
In `TasksService.createTask()`:
1. Before inserting, query the current max `position` for the given `project_id` and `column`.
2. Insert with `position = maxPosition + 1` (or `0` if no tasks exist yet).

**Fix for 3b**
In `KanbanBoard.tsx`, after a drag ends that stays in the same column (same source and destination droppableId):
1. Compute new positions for all affected tasks in the column (simple index-based: assign each task its array index as its `position`).
2. For each reordered task, call `apiMoveColumn(task.id, task.column, newPosition)` (or a new dedicated `PATCH /api/tasks/:id/position` endpoint — reuse `moveColumn` since it already accepts `position`).
3. Update local state optimistically (already done).

**Files to Change**
- `backend/src/tasks/tasks.service.ts` — `createTask()`: compute and assign `position`
- `frontend/src/components/kanban/KanbanBoard.tsx` — `onDragEnd`: persist reorder on same-column drops

**Todo List**
1. In `TasksService.createTask()`: query `MAX(position)` for `project_id` + `column`; set `position = max + 1` (0-indexed fallback).
2. In `KanbanBoard.tsx` `onDragEnd` handler: detect same-column reorder (`source.droppableId === destination.droppableId`).
3. For same-column reorder: rebuild the column array, then call `apiMoveColumn` for every task whose position changed (pass new index as `position`).
4. For cross-column drops: already works; also ensure position is sent.
5. Manual test: add tasks, drag to reorder, reload page — order should be preserved.

**🔖 Git Checkpoint**
`fix: persist manual task position — new task position, drag reorder within column`

---

## Sub-Task 4 — Fix B4: `/stuck` can read the Kanban board

**Status:** [ ] pending

**Root Cause**
`STUCK_STAGE1_SYSTEM_PROMPT` does not instruct the model to use the board state. `formatContextForPrompt()` in `ContextService` serialises tasks and history as raw JSON — but the prompt never tells the model "here is the current board state, use it to ask relevant questions."

Additionally, the user message built in `StuckService.stage1()` (line 70) only says `"The user is stuck."` — it does not surface the task titles or column layout in plain language.

**Fix**
1. Update `STUCK_STAGE1_SYSTEM_PROMPT` in `prompts.constants.ts` to explicitly instruct the model to read the project context (tasks by column) and ask questions that reference specific tasks or patterns visible on the board.
2. Update `StuckService.stage1()` user message to summarise the board in a readable format: group tasks by column and list titles (e.g., "To Do: Task A, Task B; In Progress: Task C; Stuck: Task D").
3. `formatContextForPrompt()` already includes tasks — but also ensure the column grouping is clear in the output (the current JSON dump buries it).

**Files to Change**
- `backend/src/prompts/prompts.constants.ts` — `STUCK_STAGE1_SYSTEM_PROMPT`
- `backend/src/stuck/stuck.service.ts` — `stage1()` user message construction

**Todo List**
1. Rewrite `STUCK_STAGE1_SYSTEM_PROMPT` to include an explicit instruction to read and reference the board state from the context.
2. In `StuckService.stage1()`, build a human-readable board summary (group tasks by column) and inject it into the user message.
3. Test manually: run `/stuck` and verify the diagnostic questions reference actual task names/states from the board.

**🔖 Git Checkpoint**
`fix(backend): /stuck reads kanban board state — prompt update + board summary in user message`

---

## Sub-Task 5 — Fix B5: `/notify` uses a task ID, not the project ID

**Status:** [ ] pending

**Root Cause**
In `ChatView.dispatchCommand('/notify')` (line 397–399):
```ts
const data = await apiScheduleNotify({
  task_id: projectId ?? undefined,   // ← BUG: projectId is passed, not a task_id
  scheduled_time: rest,
});
```
`NotifyService.schedule()` then queries `tasks` by this ID and gets a 404.

The deeper issue is that `/notify` in the current UX has no task picker — the user just types `/notify 2025-07-20T10:00:00` and there is no way to specify which task. The `/notify` command also needs a way to reference tasks.

**Fix**
Two-part fix:
1. **Backend**: make `task_id` optional in `NotifyService`. If no `task_id` is provided (or if it's the project ID), create the reminder linked to the project instead (add `project_id` field to reminder, or make `task_id` nullable and use `project_id` as context).
2. **Frontend**: update `/notify` command UX — when the user types `/notify <time>`, show them their current project's tasks as a quick-select, then submit with the chosen `task_id`. As a fallback (for the demo), if no task is selected, pass `project_id` as context and make `task_id` optional server-side.

**Minimal fix for demo stability (Week 3–4 scope)**
1. Make `task_id` optional in `NotifyService.schedule()` — if not provided or if the lookup fails, still create the reminder with `task_id = null` and `project_id` from the body.
2. In `ChatView`, pass `project_id` alongside the request; remove the wrong `task_id: projectId` mapping.
3. Show task quick-select in the chat when `/notify` is typed (pull tasks from current project).

**Files to Change**
- `backend/src/notify/notify.service.ts` — make `task_id` optional; accept `project_id`; skip task-not-found error when `task_id` is null
- `backend/src/notify/notify.controller.ts` — accept `project_id` in body
- `frontend/src/views/ChatView.tsx` — fix `/notify` dispatch to pass `project_id` and optionally a task from a quick-select UI

**Todo List**
1. `NotifyService.schedule()`: make `task_id` optional. If null/absent, skip task existence check; store `task_id = null`.
2. Add `project_id?: string` to the notify body in controller + service.
3. In `ChatView` `/notify` dispatch: pass `{ project_id: projectId, scheduled_time: rest }` instead of `{ task_id: projectId, ... }`.
4. Add a task quick-select step: after `/notify <time>`, fetch tasks for current project and show them as quick-reply buttons. On selection, submit with `task_id`.
5. Test: `/notify 2025-08-01T09:00:00` → reminder row inserted → no 404.

**🔖 Git Checkpoint**
`fix: /notify — make task_id optional, fix frontend passing project_id as task_id`

---

## Sub-Task 6 — Feature F1: Bell icon + notification window

**Status:** [ ] pending

**Intent**
Add a bell icon to the Sidebar header area. Clicking it opens a slide-out or dropdown panel that lists reminders for the currently active project (fetched from `GET /api/notifications?project_id=:id`). Shows pending and delivered reminders with task name, scheduled time, and status badge. A numeric badge on the bell counts pending reminders.

**Backend**
1. Add `GET /api/notifications` endpoint on a new `NotificationsController` (or extend `NotifyController`).
   - Accepts `?project_id=:id` query param.
   - Joins `reminders` with `tasks` to return `{ id, task_title, scheduled_time, delivery_status }[]`.
2. Register in `AppModule`.

**Frontend**
1. Add a `BellIcon` button to `Sidebar.tsx` (top area, next to logo).
2. `BellIcon` shows a red badge with unread count (pending reminders).
3. Clicking opens `<NotificationPanel />` — a fixed right-side drawer or absolute dropdown.
4. `NotificationPanel` fetches `GET /api/notifications?project_id=:id` on open.
5. Lists reminders: task name, time, status pill (`pending` = yellow, `delivered` = green).
6. Auto-refreshes when a new `/notify` is scheduled (listen to a `reminderCreated` custom event dispatched from `ChatView` after a successful `/notify`).

**Files to Create / Change**
- `backend/src/notify/notify.controller.ts` — add `GET /api/notifications` route
- `backend/src/notify/notify.service.ts` — add `getNotifications(projectId?)` method
- `frontend/src/components/layout/Sidebar.tsx` — add bell button + badge
- `frontend/src/components/ui/NotificationPanel.tsx` — **new** panel component
- `frontend/src/api/commands.ts` — add `apiGetNotifications(projectId?: string)`

**Todo List**
1. `NotifyService.getNotifications(projectId?)` — query reminders joined/linked to tasks; return `{ id, task_title, scheduled_time, delivery_status }[]`.
2. Add `GET /api/notifications` route (query param `project_id`).
3. `NotificationPanel.tsx`: list view with status badges; loading state; empty state ("No reminders set").
4. `Sidebar.tsx`: add bell button with `useEffect` polling or event-driven badge update.
5. In `ChatView`, dispatch `reminderCreated` custom event on successful `/notify`.
6. Wire `NotificationPanel` to open/close from bell button click.

**🔖 Git Checkpoint**
`feat(frontend): bell icon + notification panel`

---

## Sub-Task 7 — Feature F2: Settings menu

**Status:** [ ] pending

**Intent**
The Sidebar already has a `<Settings size={18} />` button (line 124 of `Sidebar.tsx`) with no `onClick`. Wire it to open a `<SettingsModal />` that covers MVP settings for the demo.

**MVP Settings Content**
| Section | Controls |
|---------|----------|
| Account | Display email (read-only), Sign Out button |
| Appearance | Theme toggle: Dark / Light (for demo; store in `localStorage('flowstate_theme')`) |
| About | App version string, link to GitHub repo |

**Implementation Notes**
- Modal approach (not a new route) — keeps the layout simple and avoids routing complexity.
- Theme toggle: add a `data-theme` attribute to `<html>` and corresponding Tailwind CSS class variants (or a CSS variable swap). If light mode is out of scope for the demo week, show it as a disabled "coming soon" control.
- The `useAuth()` context already provides `user.email` and `logout()` — use them.

**Files to Create / Change**
- `frontend/src/components/ui/SettingsModal.tsx` — **new** modal component
- `frontend/src/components/layout/Sidebar.tsx` — wire Settings button `onClick` to open modal
- `frontend/src/contexts/AuthContext.tsx` — no change needed (already exposes `user` and `logout`)

**Todo List**
1. `SettingsModal.tsx`: build modal with Account / Appearance / About sections.
2. Account section: show `user.email`; "Sign Out" button calls `logout()` and closes modal.
3. Appearance section: `localStorage`-persisted theme toggle; apply `dark`/`light` class to `<html>`.
4. About section: version string + repo link.
5. `Sidebar.tsx`: add `useState<boolean>` for `settingsOpen`; pass to `SettingsModal` as `isOpen` + `onClose`.
6. Manual test: open settings, sign out, confirm sign-out works; toggle theme (if implemented).

**🔖 Git Checkpoint**
`feat(frontend): settings modal — account, appearance, about`

---

## Dependency Order

Bug fixes B1–B5 are mostly independent and can be parallelised. Features F1 and F2 depend only on stable UI (no dependency on bug fixes).

```
B3 (position) ──────────────────────────────────────────────┐
B4 (stuck prompt) ────────────────────────────────────────── │──► merge to main
B5 (notify fix) ──► Sub-Task 6 (F1 bell panel) ─────────── │
B1 + B2 (nav + dropdown) ─────────────────────────────────── │
                Sub-Task 7 (F2 settings) ───────────────────┘
```

---

## Git Checkpoint Summary

| Checkpoint | Suggested Branch | When |
|---|---|---|
| `fix(frontend): navigate to board after accepting project tasks` | `fix/project-navigation` | Sub-Task 1 |
| `fix(frontend): refresh project list after new project is created` | `fix/project-list-refresh` | Sub-Task 2 |
| `fix: persist manual task position` | `fix/manual-sort-position` | Sub-Task 3 |
| `fix(backend): /stuck reads kanban board state` | `fix/stuck-board-context` | Sub-Task 4 |
| `fix: /notify task_id optional + correct frontend mapping` | `fix/notify-task-id` | Sub-Task 5 |
| `feat(frontend): bell icon + notification panel` | `feat/notifications-ui` | Sub-Task 6 |
| `feat(frontend): settings modal` | `feat/settings-modal` | Sub-Task 7 |

---

## Open Items (carry forward or resolve in Week 3–4)

| Item | Notes |
|---|---|
| `render.yaml` still uses `LLM_API_KEY` | Must be updated to `OPENAI_API_KEY` before next Render deploy (was flagged in current_state.md) |
| Light mode implementation | If the Appearance toggle is shipped, a full Tailwind CSS light theme is needed. Acceptable to ship as a disabled placeholder for Week 3–4 and defer to post-demo polish. |
| `/notify` task quick-select UX | The quick-select is the right UX but adds complexity. Minimum viable fix is making `task_id` optional on the backend so the feature doesn't crash. The full picker is a "should" for Week 4. |
| Demo data seeding | Pre-seeding realistic `task_history` makes the `/stuck` context richer during the live demo. Schedule before demo day. |
| Error state visual distinction | SSE errors currently render as plain gray chat bubbles. Low priority but worth a 15-minute pass before demo. |
