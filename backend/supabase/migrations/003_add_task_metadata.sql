-- =============================================================================
-- FlowState AI — Add Task Metadata
-- Migration:  003_add_task_metadata.sql
-- Description: Adds category and progress to tasks for dynamic UI
-- =============================================================================

ALTER TABLE tasks
  ADD COLUMN category VARCHAR,
  ADD COLUMN progress INTEGER NOT NULL DEFAULT 0;
