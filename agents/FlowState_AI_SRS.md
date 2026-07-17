# FlowState AI — Software Requirements Specification (SRS)

**Project:** FlowState AI
**Challenge:** July Challenge — Reimagine Creative Industries with AI
**Document Type:** Software Requirements Specification
**Version:** 1.0
**Status:** Draft for Build
**Source Document:** Final PRD (FlowState AI), v1
**Last Updated:** July 13, 2026

> **Note on scope discipline:** every requirement below traces back to the Final PRD. Nothing here introduces new product scope (e.g., no multi-user auth, no cross-project memory) — where the PRD left something as an open decision or non-goal, this SRS keeps it that way and flags it explicitly rather than silently deciding for the team.

---

## Table of Contents

1. Introduction
2. Overall Description
3. External Interface Requirements
4. System Features (Functional Requirements)
5. AI Prompt Engineering Specification
6. Non-Functional Requirements
7. Data Requirements (Database Schema)
8. Architecture & Data Flow
9. Error Handling & Edge Cases
10. MVP Priorities
11. Team Split / Ownership
12. Risks & Open Decisions
13. Success Criteria
14. Glossary

---

## 1. Introduction

### 1.1 Purpose

This document specifies the functional and non-functional requirements, data model, system architecture, and AI prompt design for FlowState AI, a chatbot-plus-kanban assistant that follows a creative or technical project from idea to completion using one shared project memory. It is written to be detailed enough that another engineer — or another AI system — could implement the product without needing to consult the team for basic design decisions.

### 1.2 Scope

FlowState AI is a single-user, single-project-at-a-time (multi-project-capable, but not cross-project-aware) assistant, delivered as a chat interface paired with a kanban board. It is built around four slash commands — `/project`, `/stuck`, `/review`, `/notify` — that all read from and write to one shared state per project. The MVP is scoped to a 3-week build for a 5-person team, targeting a live demo.

Out of scope for this SRS (per the PRD's Non-Goals): multi-user/team collaboration on a single board, cross-project memory, production-grade pattern-tracking analytics, onboarding tutorials, more than a small fixed set of `/review` personas, and offline/non-live-API operation.

### 1.3 Definitions, Acronyms, and Abbreviations

| Term                  | Definition                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------- |
| LLM                   | Large Language Model (Claude or GPT-4o, per PRD)                                          |
| PRD                   | Product Requirements Document                                                             |
| SRS                   | Software Requirements Specification                                                       |
| FR                    | Functional Requirement                                                                    |
| NFR                   | Non-Functional Requirement                                                                |
| Kanban Board          | The 4-column task board: To Do / In Progress / Stuck / Done                               |
| Block Type            | Classification of why a user is stuck: overwhelm, boredom, fear, no direction             |
| Persona               | A named critique "voice" used by `/review` (e.g., technical reviewer, big-picture editor) |
| Shared Project Memory | The single state object per project that every command reads/writes                       |
| Structured Output     | LLM response constrained to a defined JSON schema, not free text                          |

### 1.4 References

- Final PRD — FlowState AI (source document for all requirements in this SRS)
- Initial PRD Draft v1 — FlowState AI (earlier draft, superseded by Final PRD but consulted for original intent)

### 1.5 Overview

Section 2 describes the product at a high level. Section 3 covers interfaces. Section 4 is the detailed functional requirement set, organized by command/module. Section 5 is new relative to the PRD — it specifies exactly how prompts should be structured for each command, including system prompt templates and JSON schemas, so the AI pipeline is buildable without guesswork. Sections 6–9 cover non-functional requirements, database schema, architecture, and error handling. Sections 10–13 carry forward MVP priorities, ownership, risks, and success criteria from the PRD for a single source of truth.

---

## 2. Overall Description

### 2.1 Product Perspective

FlowState AI is a standalone web application, not an extension of an existing tool. It consists of a React frontend (chat interface + kanban board, in the same view), a NestJS backend (command routing, prompt orchestration, state management), and a Supabase Postgres database (single source of truth for all project state). The LLM (Claude or GPT-4o) is called by the backend as a stateless API — it holds no memory of its own; all "memory" is assembled by the backend from Supabase on every call and passed in as context.

### 2.2 Product Functions

- **Idea-to-plan breakdown** — turn a described idea (new or existing) into a structured, gap-checked task list.
- **Blocked-state diagnosis** — classify why a user is stuck before offering help.
- **Persona-based critique** — give feedback on work-in-progress through a selectable critique lens, convertible into new tasks.
- **Task reminders** — schedule and deliver nudges tied to specific tasks.
- **Persistent, visible task history** — track not just current task state but how it got there (column moves, time-in-column).

### 2.3 User Classes and Characteristics

| User Type                  | Description                                                                                                               | Access Level                                                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Creator (primary user)** | A solo user working on a self-directed project (writing, design, code, coursework). Comfortable with chat-based AI tools. | Full access to their own project(s); no access to other users' projects if multi-user is later added. MVP assumes a single demo user/session — see Section 2.6. |

There is no admin role and no secondary user class in MVP scope; this mirrors the PRD's non-goal of team/multiplayer collaboration.

### 2.4 Operating Environment

- **Client:** Modern desktop web browser (Chrome, Firefox, Edge, Safari). No dedicated mobile app.
- **Server:** NestJS backend, hosted on Render.
- **Frontend hosting:** Render (static/site hosting), consolidated with backend hosting per team decision to minimize deploy overhead during the 3-week build.
- **Database:** Supabase (managed Postgres).
- **LLM Provider:** Claude or GPT-4o via API (final choice: open decision, see Section 12).

### 2.5 Design and Implementation Constraints

- **Frontend** must be built in React; chat and kanban views must read/write the same project state so a change in one reflects in the other without a manual page reload.
- **Backend** must be built in NestJS, structured around a command-router pattern: one handler per slash command.
- **Database** must be Supabase Postgres; it is the single source of truth — no command may hold its own local/isolated state.
- **No arbitrary user-authored code execution** anywhere in the pipeline (this includes `/review` and `/stuck`, which must not execute or evaluate submitted code/scripts as part of their logic).
- **Structured LLM output only** — every LLM call that results in a state change (task creation, classification, etc.) must use a defined JSON schema (Section 5.4), not free-form text parsing.

### 2.6 Assumptions and Dependencies

**Assumptions:**

- MVP operates as a single-user experience. There is no login/auth flow specified in the PRD; the SRS assumes either (a) no authentication at all for the demo build, or (b) a single hardcoded demo account. **This is an open item the team should confirm before backend work starts** (see Section 12) — it is not implied scope creep, just a gap the PRD left open that a builder needs an answer to.
- The LLM API used will reliably return valid JSON when prompted with a structured-output schema; a validation/retry layer (Section 5.5) exists specifically because this assumption can fail.
- The team has API access/credits for the chosen LLM provider before build starts.

**Dependencies:**

| Dependency           | Purpose                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------- |
| Supabase             | Postgres database, single source of truth for all project state                              |
| Claude or GPT-4o API | Structured-output generation for task breakdowns, diagnosis classification, persona feedback |
| Render               | Hosting for frontend and backend                                                             |

---

## 3. External Interface Requirements

### 3.1 User Interfaces

- The interface shall present two coupled views on one screen: a chat panel (command entry point) and a kanban board (To Do / In Progress / Stuck / Done), such that a state change from either is reflected in both without a manual refresh.
- The kanban board shall support drag-and-drop of tasks between all four columns.
- The chat panel shall accept slash commands (`/project`, `/stuck`, `/review`, `/notify`) as the primary interaction model; free-text chat outside of these commands is not required for MVP.
- Where `/stuck` or `/project`'s gap-check requires diagnostic questions, the interface shall present them as part of the chat flow (button-style quick replies are acceptable and recommended for classification questions, to reduce typing friction).
- Where `/review` requires persona selection, the interface shall present personas as a selectable list, not free text entry.

### 3.2 Hardware Interfaces

None beyond a standard client device capable of running a modern web browser. No specialized hardware is required.

### 3.3 Software Interfaces

- **Supabase (Postgres, REST/JS client):** all reads/writes of project, task, task history, diagnosis session, review session, reminder, and persona data.
- **LLM API (Claude or GPT-4o):** structured-output completions for `/project`, `/stuck`, and `/review`. `/notify` does not require an LLM call (Section 4.4).

### 3.4 Communications Interfaces

- HTTPS for all client-server and server-LLM-API communication.
- Standard request/response HTTP for commands; a push mechanism (e.g., WebSocket or server-sent events) is recommended for delivering `/notify` reminders and reflecting board updates in real time, but polling is an acceptable MVP fallback if time is constrained.

---

## 4. System Features (Functional Requirements)

### 4.1 Project Initialization — `/project`

**Description:** Turns a described idea into a structured, gap-checked task list and seeds the kanban board. Branches based on whether the user has an existing plan.

**Functional Requirements:**

- **FR-1:** The system shall accept a free-text idea description as input to `/project`.
- **FR-2:** The system shall ask the user whether this is a brand-new idea or an existing plan they are bringing in, before generating output.
- **FR-3 (new-idea branch):** If new, the system shall break the idea into a structured task list.
- **FR-4 (existing-plan branch):** If existing, the system shall ingest what the user already has and run a gap-check against it rather than generating a task list from scratch.
- **FR-5:** In both branches, the system shall flag things the user hasn't considered yet ("gaps") as part of the same response — not as a separate follow-up step.
- **FR-6:** The system shall persist all tasks generated by `/project` directly onto the kanban board (To Do column by default) without requiring a separate manual save step.
- **FR-7:** Every task created by `/project` shall record its creation source as `/project` in its metadata (see Section 7, Task entity).

### 4.2 Stuck Diagnosis — `/stuck`

**Description:** Diagnoses the _type_ of block before offering help, rather than giving a generic suggestion.

**Functional Requirements:**

- **FR-8:** The system shall allow invocation of `/stuck` at any point during a project.
- **FR-9:** The system shall ask at least one diagnostic question before providing any advice. The system shall never return advice as the first response to `/stuck`.
- **FR-10:** The system shall classify the block into exactly one of four types: **overwhelm, boredom, fear, no direction** (see Section 5.6 for the taxonomy used in classification).
- **FR-11:** The system shall route to a distinct response path/framing per block type — the four types shall not share a single generic response template.
- **FR-12:** The system shall record the diagnostic questions asked, the classified type, and the response given as a Diagnosis Session (Section 7), linked to a task if the user specified one.
- **FR-13:** The system shall have access to the project's task history and prior diagnosis sessions when generating its diagnostic questions and response (i.e., `/stuck` may reference "this is the third time you've been stuck on a task like this").

### 4.3 Review — `/review`

**Description:** Gives persona-framed feedback on work-in-progress; feedback can generate new tasks.

**Functional Requirements:**

- **FR-14:** The system shall allow the user to select from at least one critique persona before feedback is generated.
- **FR-15:** The system shall generate feedback framed through the selected persona's lens (see Section 5.7 for persona definitions).
- **FR-16:** The system shall allow the user to convert one or more pieces of feedback into new tasks on the kanban board without leaving the chat flow.
- **FR-17:** The system shall record the persona used, the feedback given, and any resulting tasks as a Review Session (Section 7).

### 4.4 Notify — `/notify`

**Description:** Schedules a reminder tied to a specific task; does not require an LLM call.

**Functional Requirements:**

- **FR-18:** The system shall allow the user to invoke `/notify` against an existing task with a specified delivery time.
- **FR-19:** The system shall schedule the reminder and deliver it to the user at the specified time.
- **FR-20:** The system shall record the reminder as a Reminder entity (Section 7), linked to its task, with delivery status tracked (pending/delivered/failed).
- **FR-21:** A missed or failed delivery shall be detectable/loggable, not silently dropped (see NFR-11).

### 4.5 Kanban Board Module

**Functional Requirements:**

- **FR-22:** The system shall display four columns: To Do, In Progress, Stuck, Done.
- **FR-23:** The system shall support drag-and-drop movement of tasks between all four columns.
- **FR-24:** The system shall record every column change (from-column, to-column, timestamp) in an append-only Task History log (Section 7). No column change may be logged in a way that overwrites a prior entry.
- **FR-25:** The system shall reflect kanban state changes made by any command (`/project`, `/review`) in the board UI without requiring a manual refresh.

### 4.6 Shared Project Memory / AI Workspace Module

**Functional Requirements:**

- **FR-26:** Every command handler shall read relevant project state (tasks, task history, past diagnosis sessions, past review sessions) from Supabase before constructing its LLM prompt. No command may operate on locally cached or isolated state.
- **FR-27:** Every command handler that changes state shall write those changes back to Supabase before returning a response to the frontend.
- **FR-28:** If a command can be fully implemented without reading or writing shared project state, that implementation is a defect, not an acceptable shortcut (per PRD Section 7 guardrail).

---

## 5. AI Prompt Engineering Specification

This section did not exist in the PRD and is added here because "build the task list / diagnosis / feedback" is meaningless to an implementer without a concrete prompting strategy. It specifies exactly how each command should assemble context, call the LLM, and validate the result.

### 5.1 Prompt Architecture Principles

Every LLM-backed command follows the same three-part structure:

1. **System prompt** — fixed instructions defining the command's role, tone, and required output schema. Does not change per call except for the persona sub-case in `/review`.
2. **Assembled context** — dynamically pulled from Supabase: relevant task(s), task history, prior diagnosis/review sessions for this project. This is what makes "shared memory" real rather than a marketing phrase — the context block is where past state actually enters the prompt.
3. **User input** — the current message/command arguments.

All three are concatenated into a single request to the LLM API. The response must be **structured output only** (JSON matching a pre-defined schema) — never parsed from free-form prose. This avoids brittle regex/string parsing and makes validation (Section 5.5) possible.

### 5.2 Context Assembly Rules Per Command

| Command                    | Context pulled from Supabase before prompting                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/project` (new idea)      | Project metadata only (no prior tasks expected)                                                                                                        |
| `/project` (existing plan) | Any tasks/notes the user has already entered for this project                                                                                          |
| `/stuck`                   | The task in question (if specified), full task history for the project, all prior Diagnosis Sessions for this project                                  |
| `/review`                  | The task/work-in-progress in question, the selected Persona definition, prior Review Sessions for this project (to avoid repeating identical feedback) |
| `/notify`                  | The target task only — no LLM call is made (Section 4.4)                                                                                               |

### 5.3 System Prompt Templates

**`/project` system prompt (template):**

```
You are FlowState AI's project-planning module. The user will describe a
project idea, and has told you whether it is NEW or EXISTING.

If NEW: break the idea into a structured list of concrete, actionable tasks
that would take the user from idea to a finished version of this project.
Then, as part of the same response, flag 2-5 things the user has likely not
considered yet (gaps) — e.g., missing steps, unaddressed risks, or unstated
assumptions.

If EXISTING: the user will provide their current plan/tasks. Do not
regenerate a task list from scratch. Instead, review what they have and
flag 2-5 gaps: missing steps, weak spots, or things commonly forgotten for
a project of this type.

In both cases, gap-flagging is not a separate step — it is part of the same
single response.

Respond ONLY with valid JSON matching the schema provided. Do not include
any text outside the JSON object.
```

**`/stuck` system prompt (template) — Stage 1, classification:**

```
You are FlowState AI's diagnostic module. The user has indicated they are
stuck. Do NOT give advice yet. Ask 1-3 short diagnostic questions designed
to classify their block into exactly one of these types:

- overwhelm: too much to do, doesn't know where to start
- boredom: understands the task, lacks motivation/interest
- fear: avoiding due to fear of failure, judgment, or imperfection
- no_direction: doesn't know what the next concrete step even is

Use the project's task history and any prior diagnosis sessions (provided
in context) to inform your questions where relevant (e.g., if this is a
recurring pattern for this user).

Respond ONLY with valid JSON matching the schema provided.
```

**`/stuck` system prompt (template) — Stage 2, response after classification:**

```
The user's block has been classified as: {block_type}.
Their answers to the diagnostic questions were: {answers}.

Give a short, targeted response specific to this block type and this
project's context (use the task history/context provided). Do not give a
generic productivity tip — the response must clearly follow from the
diagnosed type:

- overwhelm: help break the immediate next step down further, not the whole project
- boredom: reconnect the task to the user's original motivation/goal, or suggest reframing the task
- fear: lower the stakes of the immediate next action explicitly
- no_direction: propose one single concrete next action, not a list

Respond ONLY with valid JSON matching the schema provided.
```

**`/review` system prompt (template):**

```
You are FlowState AI's critique module, currently speaking as the
following persona: {persona_name} — {persona_description}.

Give specific, actionable feedback on the user's work-in-progress from
this persona's point of view. Where useful, propose 1-3 candidate tasks
that could address the feedback (the user will choose whether to add them
to their board).

Respond ONLY with valid JSON matching the schema provided.
```

### 5.4 Structured Output Schemas

**`/project` response schema:**

```json
{
  "branch": "new | existing",
  "tasks": [{ "title": "string", "description": "string" }],
  "gaps": [{ "description": "string" }]
}
```

**`/stuck` Stage 1 (classification) response schema:**

```json
{
  "diagnostic_questions": ["string", "string"]
}
```

Note: classification of block_type happens after the user answers — see Stage 2 input below.

**`/stuck` Stage 2 (response) schema:**

```json
{
  "block_type": "overwhelm | boredom | fear | no_direction",
  "response": "string"
}
```

**`/review` response schema:**

```json
{
  "persona": "string",
  "feedback": "string",
  "suggested_tasks": [{ "title": "string", "description": "string" }]
}
```

**`/notify` — no LLM schema required.** Handled as a direct backend scheduling operation (task_id, delivery_time).

### 5.5 Validation & Retry Strategy

- **FR-29:** Every LLM response shall be validated against its expected JSON schema before being written to Supabase or shown to the user.
- **FR-30:** If validation fails (malformed JSON, missing required field, invalid enum value such as an unrecognized `block_type`), the system shall retry the LLM call once with an added instruction reiterating the schema, before surfacing an error to the user.
- **FR-31:** If validation fails twice, the system shall show a clear error state to the user (not a silent hang or a raw error dump) — see NFR-10 and Section 9.

### 5.6 Diagnosis Classification Taxonomy

This taxonomy is fixed for MVP (per PRD non-goals, expanding this is out of scope):

| Block Type       | Definition                                            | Example targeted response direction                   |
| ---------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| **overwhelm**    | Too much to do at once; doesn't know where to start   | Break the immediate next step down smaller            |
| **boredom**      | Understands the task; lacks motivation/interest       | Reconnect to original motivation, or reframe the task |
| **fear**         | Avoiding due to fear of failure/judgment/imperfection | Lower the stakes of the immediate next action         |
| **no_direction** | Doesn't know what the concrete next step even is      | Propose exactly one next action, not a list           |

### 5.7 Persona Definitions for `/review`

MVP ships with a small, fixed set (exact count is an open decision per PRD Section 12 — the following are recommended starting personas, not a final locked list):

| Persona                      | Description                                               | Framing                                           |
| ---------------------------- | --------------------------------------------------------- | ------------------------------------------------- |
| **Technical Reviewer**       | Focuses on correctness, structure, and craft-level issues | Direct, specific, detail-oriented                 |
| **Big-Picture Editor**       | Focuses on whether the work achieves its overall goal     | Holistic, asks "does this serve the point"        |
| **Target-Audience Stand-in** | Reacts as the intended audience would                     | Reaction-based, less technical, more experiential |

Personas are prompt configurations only (Section 2.5) — not separate models or fine-tunes.

---

## 6. Non-Functional Requirements

### 6.1 Performance

- **NFR-1:** `/stuck` and `/review` responses should complete in under a few seconds under normal conditions.
- **NFR-2:** `/project`'s initial breakdown-plus-gap-check may reasonably take longer than other commands given its larger output; the UI shall show a loading state, not a blank wait.
- **NFR-3:** Kanban board updates shall reflect state changes without requiring a manual page refresh.

### 6.2 Security

- **NFR-4:** Project data shall be scoped so one project's state is not visible to or writable by another project/session.
- **NFR-5:** No arbitrary user-authored scripts or unvalidated code execution shall run anywhere in the pipeline.

### 6.3 Usability

- **NFR-6:** `/stuck`'s diagnostic questions shall be presentable as quick-select options where possible, to minimize typing friction during a moment of being stuck.
- **NFR-7:** `/review` persona selection shall be a pick-list, not free text.

### 6.4 Reliability

- **NFR-8:** Given the live-demo dependency, the system shall degrade gracefully on LLM API failure — a clear error state, not a silent hang (see Section 9).
- **NFR-9:** A recorded fallback (e.g., video clip) shall exist for demo day in case of live API/network failure.
- **NFR-10:** Reminder delivery (`/notify`) shall not silently fail; a missed delivery shall be detectable/loggable.

### 6.5 Scalability

- **NFR-11:** The schema (Project → Task → Task History) shall not preclude adding multi-project or multi-user support later, even though this is out of scope for MVP.

### 6.6 Accessibility

- **NFR-12:** Standard web accessibility practices shall apply to the chat interface and drag-and-drop board. A keyboard alternative to drag-and-drop is a stretch goal, not MVP-blocking.

### 6.7 Maintainability

- **NFR-13:** The NestJS backend shall follow a modular architecture — one module per command/feature (project, stuck, review, notify, kanban) — to allow independent modification and testing.
- **NFR-14:** LLM prompt templates (Section 5.3) shall live in a single, clearly located place in the codebase (not inlined ad hoc per call site) so prompt tuning doesn't require hunting through handler logic.

---

## 7. Data Requirements (Database Schema)

This section specifies the Supabase Postgres schema in enough detail to create the tables directly. All tables use UUID primary keys unless noted.

### 7.1 Entity Overview

- **Project** — top-level container
- **Task** — a unit of work on the kanban board
- **Task History** — append-only log of task column changes
- **Diagnosis Session** — a record of a `/stuck` invocation
- **Review Session** — a record of a `/review` invocation
- **Persona** — a named critique configuration
- **Reminder** — a record of a `/notify` invocation

> **Note on User/auth:** per Section 2.6, the PRD does not specify a multi-user auth model. The schema below omits a full `User` table with credentials; if the team decides a login flow is needed before build, add a minimal `users(id, email)` table and a `user_id` foreign key on `Project`. This is flagged as an open decision (Section 12), not silently assumed either way.

### 7.2 Table Definitions

**`projects`**

| Column     | Type        | Constraints                              |
| ---------- | ----------- | ---------------------------------------- |
| id         | UUID        | PRIMARY KEY, default `gen_random_uuid()` |
| name       | VARCHAR     | NOT NULL                                 |
| created_at | TIMESTAMPTZ | NOT NULL, default `now()`                |
| state      | VARCHAR     | NOT NULL, e.g. `active`, `archived`      |

**`tasks`**

| Column               | Type        | Constraints                                              |
| -------------------- | ----------- | -------------------------------------------------------- |
| id                   | UUID        | PRIMARY KEY, default `gen_random_uuid()`                 |
| project_id           | UUID        | NOT NULL, FOREIGN KEY → projects.id                      |
| title                | VARCHAR     | NOT NULL                                                 |
| description          | TEXT        | NULLABLE                                                 |
| column               | VARCHAR     | NOT NULL, one of: `todo`, `in_progress`, `stuck`, `done` |
| created_by_command   | VARCHAR     | NOT NULL, one of: `project`, `review`, `manual`          |
| diagnosis_session_id | UUID        | NULLABLE, FOREIGN KEY → diagnosis_sessions.id            |
| created_at           | TIMESTAMPTZ | NOT NULL, default `now()`                                |

**`task_history`** _(append-only — no UPDATE or DELETE operations against this table)_

| Column      | Type        | Constraints                              |
| ----------- | ----------- | ---------------------------------------- |
| id          | UUID        | PRIMARY KEY, default `gen_random_uuid()` |
| task_id     | UUID        | NOT NULL, FOREIGN KEY → tasks.id         |
| from_column | VARCHAR     | NULLABLE (null on task creation)         |
| to_column   | VARCHAR     | NOT NULL                                 |
| changed_at  | TIMESTAMPTZ | NOT NULL, default `now()`                |

**`diagnosis_sessions`**

| Column          | Type        | Constraints                                                      |
| --------------- | ----------- | ---------------------------------------------------------------- |
| id              | UUID        | PRIMARY KEY, default `gen_random_uuid()`                         |
| project_id      | UUID        | NOT NULL, FOREIGN KEY → projects.id                              |
| task_id         | UUID        | NULLABLE, FOREIGN KEY → tasks.id                                 |
| questions_asked | JSONB       | NOT NULL                                                         |
| answers         | JSONB       | NOT NULL                                                         |
| block_type      | VARCHAR     | NOT NULL, one of: `overwhelm`, `boredom`, `fear`, `no_direction` |
| response_given  | TEXT        | NOT NULL                                                         |
| created_at      | TIMESTAMPTZ | NOT NULL, default `now()`                                        |

**`personas`**

| Column         | Type    | Constraints                              |
| -------------- | ------- | ---------------------------------------- |
| id             | UUID    | PRIMARY KEY, default `gen_random_uuid()` |
| name           | VARCHAR | NOT NULL, UNIQUE                         |
| description    | TEXT    | NOT NULL                                 |
| prompt_framing | TEXT    | NOT NULL                                 |

**`review_sessions`**

| Column             | Type        | Constraints                                             |
| ------------------ | ----------- | ------------------------------------------------------- |
| id                 | UUID        | PRIMARY KEY, default `gen_random_uuid()`                |
| project_id         | UUID        | NOT NULL, FOREIGN KEY → projects.id                     |
| task_id            | UUID        | NULLABLE, FOREIGN KEY → tasks.id                        |
| persona_id         | UUID        | NOT NULL, FOREIGN KEY → personas.id                     |
| feedback           | TEXT        | NOT NULL                                                |
| generated_task_ids | JSONB       | NULLABLE — array of task IDs created from this feedback |
| created_at         | TIMESTAMPTZ | NOT NULL, default `now()`                               |

**`reminders`**

| Column          | Type        | Constraints                                                           |
| --------------- | ----------- | --------------------------------------------------------------------- |
| id              | UUID        | PRIMARY KEY, default `gen_random_uuid()`                              |
| task_id         | UUID        | NOT NULL, FOREIGN KEY → tasks.id                                      |
| scheduled_time  | TIMESTAMPTZ | NOT NULL                                                              |
| delivery_status | VARCHAR     | NOT NULL, one of: `pending`, `delivered`, `failed`, default `pending` |
| created_at      | TIMESTAMPTZ | NOT NULL, default `now()`                                             |

### 7.3 Relationships (high level)

```
projects (1) ──< tasks (many)
tasks (1) ──< task_history (many)
tasks (1) ──0/1 diagnosis_sessions   [a task may have zero or one active diagnosis]
projects (1) ──< diagnosis_sessions (many)
tasks (1) ──< review_sessions (many, 0 or more)
review_sessions (many) ──> personas (1)
tasks (1) ──< reminders (many, 0 or more)
```

---

## 8. Architecture & Data Flow

### 8.1 High-Level System Architecture

- **Frontend (React):** two coupled views (chat + kanban) reading/writing the same project state via the backend API. No local-only state that isn't also reflected server-side.
- **Backend (NestJS):** one module per command. Each command handler follows the same lifecycle:
  1. Receive command + input from frontend.
  2. Assemble context from Supabase (Section 5.2).
  3. Build prompt (system prompt + context + input) per Section 5.3.
  4. Call LLM API, requesting structured output per Section 5.4.
  5. Validate response against schema (Section 5.5); retry once if invalid.
  6. Write resulting state changes to Supabase (new tasks, history entries, diagnosis/review records, reminders).
  7. Return updated state to frontend.
- **Database (Supabase Postgres):** single source of truth; every handler reads/writes the same tables — this is what makes "no command works in isolation" enforceable at the architecture level, not just a design intention.

### 8.2 API Endpoint Summary (indicative — align with team's REST conventions)

| Endpoint                | Method | Purpose                                                                      |
| ----------------------- | ------ | ---------------------------------------------------------------------------- |
| `/api/project`          | POST   | Invoke `/project`; returns tasks + gaps, writes to `tasks`                   |
| `/api/stuck`            | POST   | Invoke `/stuck`; two-stage (classify, then respond)                          |
| `/api/review`           | POST   | Invoke `/review`; returns feedback + suggested tasks                         |
| `/api/notify`           | POST   | Schedule a reminder against a task                                           |
| `/api/tasks/:id/column` | PATCH  | Move a task between columns (writes `task_history`)                          |
| `/api/projects/:id`     | GET    | Fetch full project state (tasks, history, sessions) for board/chat hydration |

### 8.3 Data Flow (per command invocation)

```
User input (chat)
   → Command Router (NestJS)
   → Context Assembly (Supabase read: tasks, history, sessions)
   → Prompt Construction (system prompt + context + input)
   → LLM API call (structured-output request)
   → Response Validation (schema check; retry once on failure)
   → State Write (Supabase: tasks / task_history / diagnosis_sessions / review_sessions / reminders)
   → Frontend Update (chat message + kanban board reflect new state)
```

---

## 9. Error Handling & Edge Cases

- **LLM returns malformed/non-JSON output:** retry once with a schema-reinforcement instruction (FR-30); on second failure, surface a clear, human-readable error in chat (e.g., "Something went wrong generating your task list — try again?") rather than a raw stack trace or silent hang (NFR-8).
- **LLM returns an invalid `block_type` (not one of the four defined values):** treat as a validation failure (Section 5.5) and retry; never write an unrecognized block type to `diagnosis_sessions`.
- **`/stuck` invoked with no task specified:** allowed — `task_id` on `diagnosis_sessions` is nullable; the diagnosis still uses project-level task history as context.
- **`/notify` scheduled time has already passed:** the system should reject the request client-side with a validation message rather than silently scheduling a reminder that will never fire correctly.
- **Reminder delivery fails (e.g., push/notification channel down):** mark `delivery_status = 'failed'` rather than leaving it `pending` indefinitely, so failures are queryable/loggable (NFR-10).
- **LLM API is unreachable (network/API outage):** all command handlers should fail fast with a visible error state; this is the scenario the recorded demo fallback (NFR-9) exists for.
- **Task moved to a column while a diagnosis/review session referencing it is in progress:** the session record should still complete and link to the task's ID; task history should log the move independently of session completion (they are not blocking on each other).

---

## 10. MVP Priorities

**Must**

- `/project` — new-vs-existing branch, task breakdown, gap-check, kanban seeding
- `/stuck` — diagnosis step before response
- Kanban board UI (drag-and-drop, 4 columns)

**Should**

- `/review` with persona selection
- `/notify` — per-task reminders

**Could**

- Pattern-tracking nudges from task history (e.g., "editing tasks keep getting skipped")
- Proactive check-ins on stale tasks (building on `/notify` infrastructure)
- Seeded demo projects with fake history for a convincing live demo
- Cross-project memory
- Idea-precedent check `/similar` — surfaces similar existing products/projects as a reference point

---

## 11. Team Split / Ownership

- **Backend (2)** — state schema, command routing, LLM orchestration (the core IP of the product)
- **Frontend (1)** — chat interface + kanban board
- **Content/UX (1)** — diagnosis question trees, checklist design, persona design, prompt tuning
- **Polish/Demo (1)** — pattern-tracking logic, seeded demo data, nudges, pitch/demo prep

---

## 12. Risks & Open Decisions

**Risks**

- Pattern-tracking on zero real data looks fake → pre-seed demo projects with realistic fake history before demo day.
- Scope creep → ship the Must-haves first; everything else is additive.
- Prompt design depends on schema → backend and content/UX need to agree on trackable fields early.
- `/stuck` must diagnose before advising — resist making it one-shot; the diagnosis step is the core differentiator.
- `/project` needs a branch for new vs. existing ideas — gap-check flow should feel different in each branch.
- Live demo dependency risk — have a fallback (recorded clip) in case of API/wifi issues on stage.
- Context window limitations — long-running projects accumulate task history; may need summarization before being fed back into prompts.
- Hallucination risk — structured-output parsing needs validation (Section 5.5), since a malformed task list or misclassified block type breaks the flow visibly.
- Latency — `/project`'s full breakdown-plus-gap-check may need a loading state, not just a spinner.
- API cost — token usage across repeated `/stuck` and `/review` calls should be monitored during demo rehearsals.
- **Naming collision risk (flagged in prior review):** avoid naming the idea-precedent feature `/existing` — that word is already used for `/project`'s new-vs-existing branch. Current working command name is `/similar`.

**Open Decisions**

| Topic                                                  | Current Direction                                                                                                           |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Final product name                                     | FlowState AI                                                                                                                |
| Which LLM API                                          | Claude or GPT-4o — cost/rate-limit tradeoffs still to be evaluated                                                          |
| Number of critique personas for `/review` at launch    | TBD — three recommended starting personas in Section 5.7                                                                    |
| Pattern-tracking: real feature or demo-only            | TBD                                                                                                                         |
| Onboarding flow — tutorial project for new users?      | TBD                                                                                                                         |
| **Authentication model for MVP**                       | **Not specified in PRD — team must decide: no auth vs. single demo account, before backend build starts (Section 2.6/7.1)** |
| Real-time update mechanism (WebSocket/SSE vs. polling) | TBD — polling acceptable fallback if time-constrained                                                                       |

---

## 13. Success Criteria

The MVP is successful when:

- A user can run `/project` on a brand-new idea and receive a structured task list seeded directly onto the kanban board.
- A user can run `/project` on an existing plan and receive a gap-check that reflects what's already there.
- A user can run `/stuck` and receive a diagnosis question before any advice — never a generic response as the first reply.
- `/stuck` correctly routes to a distinct response for at least the four defined block types.
- A user can run `/review`, select a persona, and receive feedback framed through that persona.
- Feedback from `/review` can be turned into new tasks on the board without leaving the chat flow.
- A user can set a `/notify` reminder on a task and receive it at the scheduled time.
- The kanban board supports drag-and-drop across all four columns and reflects command-driven changes in real time.
- Task history is logged and queryable (even if pattern-tracking nudges themselves are demo-only for this round).
- A full run-through of `/project` → `/stuck` → `/review` → `/notify` on a single project completes without manual data entry, demonstrating the shared-memory pitch end-to-end.

---

## 14. Glossary

- **Shared Project Memory:** the single state object per project (tasks, history, diagnosis/review sessions) that every command reads from and writes to.
- **Block Type:** one of four fixed classifications (overwhelm, boredom, fear, no_direction) used by `/stuck` to diagnose why a user is blocked.
- **Persona:** a named critique configuration used by `/review`, implemented as a prompt framing rather than a separate model.
- **Structured Output:** an LLM response constrained to a pre-defined JSON schema, validated before being used to change state.
- **Task History:** an append-only log of a task's column changes, used to power (future) pattern-tracking.
