-- =============================================================================
-- FlowState AI — Initial Schema Migration
-- Migration:  001_initial_schema.sql
-- Description: Creates all tables for the FlowState AI MVP.
--              Auth decision (locked): single demo user, user_id FK on
--              projects so the schema is extensible to multi-user later.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- users
-- One row per user. MVP ships with a single seeded demo account (see 002_seed).
-- A full auth system is out of scope; this table exists so user_id FKs on
-- projects are valid from day one and adding real auth later needs no schema change.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email      VARCHAR     NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- projects
-- Top-level container for a creator's work.
-- state: 'active' | 'archived'
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       VARCHAR     NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  state      VARCHAR     NOT NULL DEFAULT 'active'
    CONSTRAINT projects_state_check CHECK (state IN ('active', 'archived'))
);

-- -----------------------------------------------------------------------------
-- personas
-- Fixed set of critique "voices" used by /review.
-- Seeded in 002_seed.sql — no admin UI needed for MVP.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS personas (
  id             UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  name           VARCHAR NOT NULL UNIQUE,
  description    TEXT    NOT NULL,
  prompt_framing TEXT    NOT NULL
);

-- -----------------------------------------------------------------------------
-- tasks
-- Individual units on the kanban board.
-- column:            'todo' | 'in_progress' | 'stuck' | 'done'
-- created_by_command: 'project' | 'review' | 'manual'
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tasks (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id           UUID        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title                VARCHAR     NOT NULL,
  description          TEXT,
  "column"               VARCHAR     NOT NULL DEFAULT 'todo'
    CONSTRAINT tasks_column_check CHECK ("column" IN ('todo', 'in_progress', 'stuck', 'done')),
  created_by_command   VARCHAR     NOT NULL DEFAULT 'manual'
    CONSTRAINT tasks_created_by_command_check CHECK (created_by_command IN ('project', 'review', 'manual')),
  diagnosis_session_id UUID,       -- FK added after diagnosis_sessions table exists (see below)
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- task_history
-- APPEND-ONLY — no UPDATE or DELETE operations should ever run against this table.
-- Every column move (including initial placement) is logged here.
-- from_column is NULL on task creation (the task had no prior column).
-- This log is first-class data, not a debug log — it powers pattern-tracking.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS task_history (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id     UUID        NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  from_column VARCHAR
    CONSTRAINT task_history_from_column_check CHECK (from_column IN ('todo', 'in_progress', 'stuck', 'done')),
  to_column   VARCHAR     NOT NULL
    CONSTRAINT task_history_to_column_check CHECK (to_column IN ('todo', 'in_progress', 'stuck', 'done')),
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- diagnosis_sessions
-- Record of a /stuck invocation.
-- block_type: 'overwhelm' | 'boredom' | 'fear' | 'no_direction'
-- questions_asked / answers: stored as JSONB arrays of strings.
-- task_id is nullable — /stuck may be invoked without a specific task.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS diagnosis_sessions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id      UUID        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id         UUID        REFERENCES tasks(id) ON DELETE SET NULL,
  questions_asked JSONB       NOT NULL DEFAULT '[]',
  answers         JSONB       NOT NULL DEFAULT '[]',
  block_type      VARCHAR     NOT NULL
    CONSTRAINT diagnosis_sessions_block_type_check
      CHECK (block_type IN ('overwhelm', 'boredom', 'fear', 'no_direction')),
  response_given  TEXT        NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Now that diagnosis_sessions exists, add the FK from tasks.diagnosis_session_id.
ALTER TABLE tasks
  ADD CONSTRAINT tasks_diagnosis_session_id_fk
  FOREIGN KEY (diagnosis_session_id)
  REFERENCES diagnosis_sessions(id)
  ON DELETE SET NULL;

-- -----------------------------------------------------------------------------
-- review_sessions
-- Record of a /review invocation.
-- generated_task_ids: JSONB array of UUID strings for tasks created from feedback.
-- task_id is nullable — /review may reference a work-in-progress not yet on board.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS review_sessions (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id          UUID        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id             UUID        REFERENCES tasks(id) ON DELETE SET NULL,
  persona_id          UUID        NOT NULL REFERENCES personas(id),
  feedback            TEXT        NOT NULL,
  generated_task_ids  JSONB                   DEFAULT '[]',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- reminders
-- Record of a /notify invocation.
-- delivery_status: 'pending' | 'delivered' | 'failed'
-- A failed delivery is never silently dropped — it must be marked 'failed'
-- so it is queryable and loggable (SRS NFR-10).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reminders (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id         UUID        NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  scheduled_time  TIMESTAMPTZ NOT NULL,
  delivery_status VARCHAR     NOT NULL DEFAULT 'pending'
    CONSTRAINT reminders_delivery_status_check
      CHECK (delivery_status IN ('pending', 'delivered', 'failed')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Indexes — covering the most common query patterns
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_projects_user_id         ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id         ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_column             ON tasks("column");
CREATE INDEX IF NOT EXISTS idx_task_history_task_id     ON task_history(task_id);
CREATE INDEX IF NOT EXISTS idx_diagnosis_project_id     ON diagnosis_sessions(project_id);
CREATE INDEX IF NOT EXISTS idx_review_project_id        ON review_sessions(project_id);
CREATE INDEX IF NOT EXISTS idx_reminders_scheduled_time ON reminders(scheduled_time);
CREATE INDEX IF NOT EXISTS idx_reminders_status         ON reminders(delivery_status);
