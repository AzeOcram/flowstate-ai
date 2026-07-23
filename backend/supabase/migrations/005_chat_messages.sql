-- =============================================================================
-- FlowState AI — Migration 005
-- Description: Adds chat_messages table to store AI chat history for a project.
-- =============================================================================

CREATE TABLE IF NOT EXISTS chat_messages (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID        REFERENCES projects(id) ON DELETE CASCADE,
  role        VARCHAR     NOT NULL CONSTRAINT chat_messages_role_check CHECK (role IN ('user', 'assistant', 'system')),
  text        TEXT        NOT NULL,
  is_error    BOOLEAN     DEFAULT FALSE,
  metadata    JSONB       DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_project_id ON chat_messages(project_id);
