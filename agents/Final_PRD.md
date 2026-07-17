# **Product Requirements Document (Draft v1)** {#product-requirements-document-draft-v1 .unnumbered}

**Project name:** FlowState AI **Challenge:** July Challenge ---
Reimagine Creative Industries with AI **Team size:** 5 **Timeline:** \~3
weeks

## **1. Product Overview** {#product-overview .unnumbered}

## FlowState AI is an AI-powered chatbot assistant paired with a shared-memory kanban board that guides creators --- writers, designers, developers, and students --- through an entire project lifecycle, from first idea to finished work. Unlike single-purpose AI tools that generate content, critique work, or plan tasks in isolated sessions, FlowState AI operates through slash commands (/project, /stuck, /review, /notify) that all read from and write to the same underlying project state. This means the assistant\'s advice at any point in the process is informed by everything that came before it --- the original idea, the task history, past blocks, and past feedback. {#flowstate-ai-is-an-ai-powered-chatbot-assistant-paired-with-a-shared-memory-kanban-board-that-guides-creators-writers-designers-developers-and-students-through-an-entire-project-lifecycle-from-first-idea-to-finished-work.-unlike-single-purpose-ai-tools-that-generate-content-critique-work-or-plan-tasks-in-isolated-sessions-flowstate-ai-operates-through-slash-commands-project-stuck-review-notify-that-all-read-from-and-write-to-the-same-underlying-project-state.-this-means-the-assistants-advice-at-any-point-in-the-process-is-informed-by-everything-that-came-before-it-the-original-idea-the-task-history-past-blocks-and-past-feedback. .unnumbered}

## The product\'s core wedge is diagnostic, not generative: rather than handing creators generic prompts or templates, FlowState AI first figures out _why_ someone is stuck or _what_ they\'re missing, then responds accordingly. The kanban board is not just a visual to-do list --- it\'s a living history log that powers this diagnostic behavior over time. {#the-products-core-wedge-is-diagnostic-not-generative-rather-than-handing-creators-generic-prompts-or-templates-flowstate-ai-first-figures-out-why-someone-is-stuck-or-what-theyre-missing-then-responds-accordingly.-the-kanban-board-is-not-just-a-visual-to-do-list-its-a-living-history-log-that-powers-this-diagnostic-behavior-over-time. .unnumbered}

## **2. Problem Statement** {#problem-statement .unnumbered}

## Creators working on any kind of project, such as writing, design, code, coursework, consistently run into the same four friction points: {#creators-working-on-any-kind-of-project-such-as-writing-design-code-coursework-consistently-run-into-the-same-four-friction-points .unnumbered}

## **Idea paralysis** --- not knowing how to start or structure a new project

## **Blind spots** --- not knowing what they\'ve forgotten to plan for

## **Mid-process blocks** --- getting stuck with no clarity on why, or what to do next

## **Quality uncertainty** --- not knowing if what they\'ve made is actually good

## Existing AI creative tools address exactly one of these moments at a time (a generator, a planner, or a critique bot) and have no memory of the project between sessions. Each interaction starts from zero, forcing the creator to re-explain context every time and leaving no way for the tool to notice patterns --- like the same type of task always stalling, or the same kind of block recurring. There is no AI tool today that stays with a project across its full lifecycle with shared, persistent context. {#existing-ai-creative-tools-address-exactly-one-of-these-moments-at-a-time-a-generator-a-planner-or-a-critique-bot-and-have-no-memory-of-the-project-between-sessions.-each-interaction-starts-from-zero-forcing-the-creator-to-re-explain-context-every-time-and-leaving-no-way-for-the-tool-to-notice-patterns-like-the-same-type-of-task-always-stalling-or-the-same-kind-of-block-recurring.-there-is-no-ai-tool-today-that-stays-with-a-project-across-its-full-lifecycle-with-shared-persistent-context. .unnumbered}

## **3. Product Goals** {#product-goals .unnumbered}

## **Diagnose before advising.** Every point of friction (starting, planning, blocking, evaluating) should be met with a diagnostic step first, not a generic canned response.

## **Unify the toolchain.** Replace the need to juggle separate idea-generation, planning, critique, and reminder tools with one assistant that shares context across all of them.

## **Make project state persistent and visible.** The Kanban board should reflect not just what\'s currently true, but the history of how a task got there (time in column, times moved back), so the system and the user can see patterns.

## **Close the loop between feedback and action.** Critique and diagnosis shouldn\'t just be advice delivered and forgotten; they should be able to generate new, trackable tasks on the board.

## **4. Non-Goals (MVP Scope)** {#non-goals-mvp-scope .unnumbered}

## To protect the 3-week timeline, the MVP explicitly does not attempt to: {#to-protect-the-3-week-timeline-the-mvp-explicitly-does-not-attempt-to .unnumbered}

## Support cross-project memory --- each project\'s history is self-contained for MVP; the assistant does not yet learn from a user\'s other projects.

## Ship real, production-grade pattern-tracking --- nudges like \"editing tasks keep getting skipped\" may be demo-only (pre-seeded fake history) rather than a fully live analytics feature, per open question in the source PRD.

## Build proactive/automatic check-ins on stale tasks beyond the basic /notify reminder infrastructure --- this is stretch scope, not MVP.

## Support team/multiplayer collaboration on a single board --- MVP is single-user.

## Offer onboarding tutorials or guided first-run flows --- this is an open question for the team, not committed MVP scope.

## Build more than a small, fixed set of critique personas for /review --- persona count/breadth is intentionally deferred.

## Guarantee offline or non-live-API operation --- a recorded fallback for demo day covers this risk instead of building true offline support.

## The Must-Have MVP is limited to: /project (idea → task breakdown + gap-check → kanban board), /stuck (diagnosis → targeted response), and the kanban board UI itself. /review and /notify are Should-Have, not blocking for the initial demo. {#the-must-have-mvp-is-limited-to-project-idea-task-breakdown-gap-check-kanban-board-stuck-diagnosis-targeted-response-and-the-kanban-board-ui-itself.-review-and-notify-are-should-have-not-blocking-for-the-initial-demo. .unnumbered}

## **5. Target Users** {#target-users .unnumbered}

## **Primary persona: The mid-project creator.** Someone actively working on a self-directed creative or technical project --- a short story, a portfolio piece, a side project, a class assignment, a design deliverable --- who works largely solo or with light oversight, and who has hit (or will hit) one of the four core friction points. They are comfortable with chat-based AI tools but frustrated by how disconnected and stateless those tools currently are. {#primary-persona-the-mid-project-creator.-someone-actively-working-on-a-self-directed-creative-or-technical-project-a-short-story-a-portfolio-piece-a-side-project-a-class-assignment-a-design-deliverable-who-works-largely-solo-or-with-light-oversight-and-who-has-hit-or-will-hit-one-of-the-four-core-friction-points.-they-are-comfortable-with-chat-based-ai-tools-but-frustrated-by-how-disconnected-and-stateless-those-tools-currently-are. .unnumbered}

## Within that, three overlapping sub-groups are especially relevant to MVP scope: {#within-that-three-overlapping-sub-groups-are-especially-relevant-to-mvp-scope .unnumbered}

## **Starters** --- people with an idea but no plan, who need /project to turn a vague concept into a structured, gap-checked task list.

## **The stuck** --- people mid-project who\'ve stalled and don\'t know why, who need /stuck\'s diagnostic flow rather than another generic \"try free-writing\" suggestion.

## **Students and solo builders** --- a natural early-adopter segment because their projects are well-scoped, time-boxed, and graded/reviewed, making the value of diagnosis + history especially visible.

## Secondary/future personas (not MVP focus) include teams needing shared boards and repeat users whose value would compound via cross-project memory. {#secondaryfuture-personas-not-mvp-focus-include-teams-needing-shared-boards-and-repeat-users-whose-value-would-compound-via-cross-project-memory. .unnumbered}

## **6. User Journey / Workflow** {#user-journey-workflow .unnumbered}

## **Start.** The user runs /project and describes their idea. The assistant asks whether this is a brand-new idea or an existing plan they\'re bringing in.

## _New idea:_ the assistant breaks it into a structured task list and flags gaps or things not yet considered, as one continuous flow.

## _Existing plan:_ the flow branches --- the assistant works from what the user already has and checks it for gaps, rather than generating from scratch.

## **Board seeded.** The resulting tasks populate the kanban board (To Do / In Progress / Stuck / Done). From this point on, every task\'s movement and time-in-column is logged as history, not just current state.

## **Work happens.** The user moves tasks across the board as they make progress, same as any kanban tool.

## **Getting stuck.** When the user hits a wall, they run /stuck. The assistant does not immediately advise --- it first asks diagnostic questions to identify the _type_ of block (overwhelm, boredom, fear, no direction), then gives targeted help specific to that diagnosis and to the project\'s own context.

## **Getting feedback.** When the user has a work-in-progress piece, they run /review, select a critique persona, and receive specific feedback. That feedback can generate new follow-up tasks directly onto the board, closing the loop between critique and action.

## **Staying on track.** The user can run /notify on any task to schedule a reminder/nudge, delivered at a set time.

## **Compounding value.** Because all of this reads and writes the same shared state, later interactions get smarter: /stuck already knows the project\'s task history and prior blocks; /review outcomes feed the board; and (stretch scope) pattern-tracking can eventually surface recurring behaviors, like a task type that consistently stalls.

## **7. Core Concept (Shared Project Memory)** {#core-concept-shared-project-memory .unnumbered}

## The single idea the whole product is built to protect: **every command operates on one shared project state, not its own isolated context.** {#the-single-idea-the-whole-product-is-built-to-protect-every-command-operates-on-one-shared-project-state-not-its-own-isolated-context. .unnumbered}

## Concretely, this means: {#concretely-this-means .unnumbered}

## The kanban board is the canonical record of project state --- but it stores **history**, not just a current snapshot: time spent in each column, and how many times a task has moved backward.

## /project, /stuck, /review, and /notify are not four separate tools that happen to share a UI --- they are four entry points into the same underlying task/session data model. A diagnosis in /stuck can reference tasks created by /project. Feedback from /review can write new tasks back onto the board. /notify reminders attach to real tasks with real history, not arbitrary standalone alerts.

## This shared memory is what makes diagnosis possible at all: without task history, /stuck can only ask generic questions; with it, /stuck can reason about _this specific project\'s_ patterns.

## **Guardrail for the team:** if any command can be fully implemented without reading or writing shared project state, that implementation has broken the core differentiator and should be treated as a bug, not a shortcut --- regardless of how much faster it might be to build in isolation.

## This is why the PRD frames shared memory as \"the thing to protect at all costs\" --- it is not a nice-to-have architectural detail, it is the entire reason FlowState AI is different from a generic AI chatbot bolted onto a kanban board. {#this-is-why-the-prd-frames-shared-memory-as-the-thing-to-protect-at-all-costs-it-is-not-a-nice-to-have-architectural-detail-it-is-the-entire-reason-flowstate-ai-is-different-from-a-generic-ai-chatbot-bolted-onto-a-kanban-board. .unnumbered}

## **8. Features** {#features .unnumbered}

### **8.1 AI Workspace** {#ai-workspace .unnumbered}

The AI Workspace is the layer that makes every command feel like part of
one continuous relationship with the project, not a series of
disconnected prompts.

- **Shared Project Memory** --- a single underlying state object per

  > project (tasks, task history, past diagnoses, past review
  > feedback) that every command reads from and writes to. No command
  > is allowed to run \"stateless\"; this is the rule the rest of the
  > product is built to protect.

- **Diagnosis Logic** --- before giving advice, the AI Workspace runs

  > a lightweight classification step (used by /stuck, and partially
  > by /project\'s gap-check) to figure out _what kind_ of problem the
  > user actually has, rather than jumping straight to a generic
  > suggestion.

- **Personas** --- a set of critique \"voices\" (e.g. a technical
  > reviewer, a big-picture editor, a target-audience stand-in) that
  > /review uses to frame feedback differently depending on what the
  > user picks. Personas are prompt configurations, not separate
  > models.

### **8.2 Project Management** {#project-management .unnumbered}

- **Kanban Board** --- four columns (To Do / In Progress / Stuck /

  > Done), drag-and-drop, auto-populated by AI commands rather than
  > manually built from scratch.

- **Tasks** --- individual units on the board; each task carries

  > metadata beyond its title/column (created-by-command, linked
  > diagnosis or review session, reminder state).

- **Task History** --- every column move and timestamp is logged, not
  > overwritten. This log is what powers pattern-tracking nudges later
  > (e.g. \"editing tasks keep getting skipped\") and is treated as
  > first-class data, not a debug log.

### **8.3 Core Commands** {#core-commands .unnumbered}

---

**Command** **Trigger** **Behavior** **Output**

---

/project User Asks whether there\'s an existing Seeded/updated
describes an plan to build on; branches Kanban board + a
idea, new or accordingly. For new ideas, list of flagged
existing breaks the idea into a structured gaps
task list. For existing plans,  
ingests what\'s already there and
runs a gap-check. In both  
branches, flags things the user  
hasn\'t considered yet as part of
the same flow (not a separate  
step).

/stuck User is Runs the diagnosis step first --- A block-type
mid-process classifies the block into a type diagnosis +
and blocked (overwhelm / boredom / fear / no targeted,
direction) using targeted type-specific
questions --- before offering any guidance
help. Never gives a generic  
\"here\'s a prompt\" response as  
a first move.

/review User wants User selects a critique persona; Persona-framed
feedback on the AI gives feedback framed feedback +
work in through that persona\'s lens. optional new
progress Feedback can be converted into tasks
new tasks on the board rather  
than living only as chat text.

/notify User wants a User specifies a task and a time; Scheduled
reminder tied the system schedules a nudge and reminder,
to a specific delivers it at that time. delivered
task notification
------------------------------------------------------------------------------

## **9. Functional Requirements** {#functional-requirements .unnumbered}

The system shall:

- Allow a user to start a new project via /project and receive a

  > structured task breakdown.

- Allow a user to continue an existing project via /project and

  > receive a gap-check against what\'s already planned.

- Persist all tasks generated by /project directly onto the Kanban

  > board without a separate manual step.

- Allow a user to invoke /stuck at any point and receive a diagnosis

  > question (or short sequence of questions) before any advice is
  > given.

- Classify a /stuck session into one of the defined block types

  > (overwhelm / boredom / fear / no direction) and route to a
  > distinct response path per type.

- Allow a user to invoke /review and select from at least one critique

  > persona.

- Allow /review output to be converted into one or more new tasks on

  > the board.

- Allow a user to invoke /notify against an existing task with a

  > specified delivery time.

- Deliver a scheduled /notify reminder to the user at the specified

  > time.

- Record every task\'s column changes with timestamps in a persistent

  > task history log.

- Allow drag-and-drop movement of tasks between the four Kanban

  > columns.

- Make task history, past diagnoses, and past review sessions readable
  > by every command (no command may operate without access to shared
  > project state).

## **10. Data Model** {#data-model .unnumbered}

**Core entities:**

- **Project** --- top-level container; holds a reference to its Kanban

  > board and overall metadata (name, created date, current state).

- **Task** --- individual unit on the Kanban board; belongs to a

  > Project; has a current column, creation source (which command
  > created it), and links to any related diagnosis/review session.

- **Task History** --- append-only log of column changes per Task

  > (from-column, to-column, timestamp); never overwritten, only added
  > to.

- **Diagnosis Session** --- record of a /stuck invocation: the

  > questions asked, the classified block type, and the response
  > given. Linked to the Task it was raised against (if any).

- **Review Session** --- record of a /review invocation: the persona

  > selected, the feedback given, and any tasks it generated.

- **Reminder** --- record of a /notify invocation: the linked Task,

  > scheduled time, delivery status.

- **Persona** --- a named critique configuration (name, description,
  > prompt framing) selectable within /review.

**Relationships (high level):** Project → many Tasks → many Task History
entries; Task → zero-or-one Diagnosis Session; Task → zero-or-many
Review Sessions; Task → zero-or-many Reminders; Review Session → one
Persona.

## **11. Architecture** {#architecture .unnumbered}

**High-level system architecture:**

- A React frontend serves two coupled views --- the chat interface

  > (command entry point) and the Kanban board --- both reading from
  > and writing to the same project state, so a change in one is
  > reflected in the other without a page reload.

- A NestJS backend exposes command-routing logic: each slash command

  > maps to a handler that (a) pulls relevant shared state, (b)
  > constructs a prompt/request to the LLM API, (c) parses the
  > structured response, and (d) writes any resulting changes (tasks,
  > history entries, reminders) back to the database.

- Supabase (Postgres) is the single source of truth for all shared
  > state --- this is what makes the \"no command works in isolation\"
  > rule enforceable at the architecture level, since every handler
  > reads/writes the same tables rather than keeping local state.

**AI pipeline (per command invocation):**

1.  Command received by backend router.

2.  Router assembles context: relevant task(s), task history, past

    > diagnosis/review sessions for this project.

3.  Context + user input sent to LLM API with a structured-output prompt

    > (JSON schema appropriate to the command --- e.g. task list for
    > /project, block-type classification for /stuck).

4.  Response parsed and validated against expected schema.

5.  Resulting state changes (new tasks, history entries, diagnosis

    > records) committed to Supabase.

6.  Frontend receives updated state and reflects it in both chat and
    > Kanban views.

**Data flow:** User input → Command Router → Context Assembly (Supabase
read) → LLM API call → Structured response parsing → State write
(Supabase) → Frontend update (chat + board).

## **12. Tech Stack** {#tech-stack .unnumbered}

- **Frontend:** React --- chat UI + Kanban board (drag-and-drop)

- **Backend:** NestJS --- command routing, state model, prompt

  > orchestration

- **Database:** Supabase (Postgres) --- projects, tasks, task history

  > log, diagnosis/review session logs, reminders

- **LLM API:** Claude or GPT-4o --- structured JSON output for task

  > breakdowns, gap-checks, diagnosis classification, and
  > persona-framed feedback

- **Hosting:** Render (frontend + backend), Supabase (hosted DB) ---
  > single platform for both frontend and backend to keep
  > deploy/config overhead low given the 3-week timeline

## **13. Non-Functional Requirements** {#non-functional-requirements .unnumbered}

**Performance**

- Command responses (chat + board update) should feel conversational

  > --- target under a few seconds for typical /stuck and /review
  > calls; /project\'s initial breakdown may reasonably take longer
  > given its larger output.

- Kanban board updates should reflect state changes without requiring
  > a manual refresh.

**Security**

- Project data should be scoped so one project\'s state isn\'t visible

  > to or writable by another project/session.

- No use of arbitrary user-authored scripts or unvalidated code
  > execution anywhere in the pipeline.

**Scalability**

- Not a primary concern for the 3-week MVP/demo scope, but the schema
  > (Project → Task → Task History) should not preclude adding
  > multi-project or multi-user support later.

**Reliability**

- Given the live-demo dependency, the system should degrade gracefully

  > on LLM API failure (clear error state rather than a silent hang)
  > and have a fallback plan (recorded clip) for demo day.

- Reminder delivery (/notify) should not silently fail --- a missed
  > delivery should be detectable/loggable.

**Accessibility**

- Standard web accessibility practices for the chat interface and
  > drag-and-drop board (keyboard alternative to drag-and-drop is a
  > stretch goal, not MVP-blocking).

## **14. MVP Priorities** {#mvp-priorities .unnumbered}

**Must**

- /project --- new-vs-existing branch, task breakdown, gap-check,

  > Kanban seeding

- /stuck --- diagnosis step before response

- Kanban board UI (drag-and-drop, 4 columns)

**Should**

- /review with persona selection

- /notify --- per-task reminders

**Could**

- Pattern-tracking nudges from task history (e.g. \"editing tasks keep

  > getting skipped\")

- Proactive check-ins on stale tasks (building on /notify

  > infrastructure)

- Seeded demo projects with fake history for a convincing live demo

- Cross-project memory

- Idea-precedent check /similar --- surfaces similar existing
  > products/projects as a reference point

## **15. Team Split / Ownership** {#team-split-ownership .unnumbered}

- **Backend (2)** --- state schema, command routing, LLM orchestration

  > (the core IP of the product)

- **Frontend (2)** --- chat interface + Kanban board

- **Content/UX (3)** --- diagnosis question trees, checklist design,

  > persona design, prompt tuning

- **Polish/Demo (5)** --- pattern-tracking logic, seeded demo data,
  > nudges, pitch/demo prep

## **16. Risks (+ Open Decisions)** {#risks-open-decisions .unnumbered}

**Risks**

- **Pattern-tracking on zero real data looks fake** → pre-seed demo

  > projects with realistic fake history before demo day.

- **Scope creep** → ship the Must-Haves first; everything else is

  > additive.

- **Prompt design depends on schema** → backend and content/UX need to

  > agree on trackable fields early.

- **/stuck must diagnose before advising** --- resist making it

  > one-shot; the diagnosis step is the core differentiator.

- **/project needs a branch for new vs. existing ideas** --- the

  > gap-check flow should feel different depending on whether
  > someone\'s starting fresh or already mid-plan.

- **Live demo dependency risk** --- have a fallback (recorded clip) in

  > case of API/wifi issues on stage.

- **Context window limitations** --- long-running projects accumulate

  > task history; may need summarization before it\'s fed back into
  > prompts.

- **Hallucination risk** --- structured-output parsing needs

  > validation, since a malformed task list or misclassified block
  > type breaks the flow visibly.

- **Latency** --- /project\'s full breakdown-plus-gap-check may be

  > slow enough to need a loading state, not just a spinner.

- **API cost** --- token usage across repeated /stuck and /review
  > calls should be monitored, especially during demo rehearsals.

**Open Decisions**

---

**Topic** **Current Direction**

---

Which LLM API Claude or GPT-4o --- cost/rate-limit
tradeoffs still to be evaluated

Number of critique personas for TBD
/review at launch

Pattern-tracking: real feature TBD
or demo-only

Onboarding flow --- tutorial TBD
project for new users?
-----------------------------------------------------------------------

## **17. Success Criteria** {#success-criteria .unnumbered}

The MVP is successful when:

- A user can run /project on a brand-new idea and receive a structured

  > task list seeded directly onto the Kanban board.

- A user can run /project on an existing plan and receive a gap-check

  > that reflects what\'s already there.

- A user can run /stuck and receive a diagnosis question before any

  > advice --- never a generic response as the first reply.

- /stuck correctly routes to a distinct response for at least the four

  > defined block types.

- A user can run /review, select a persona, and receive feedback

  > framed through that persona.

- Feedback from /review can be turned into new tasks on the board

  > without leaving the chat flow.

- A user can set a /notify reminder on a task and receive it at the

  > scheduled time.

- The Kanban board supports drag-and-drop across all four columns and

  > reflects command-driven changes in real time.

- Task history is logged and queryable (even if pattern-tracking

  > nudges themselves are demo-only for this round).

- A full run-through of /project → /stuck → /review → /notify on a
  > single project completes without manual data entry, demonstrating
  > the shared-memory pitch end-to-end.
