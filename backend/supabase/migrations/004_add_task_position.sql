-- =============================================================================
-- FlowState AI — Add Task Position
-- Migration:  004_add_task_position.sql
-- Description: Adds position to tasks for manual Kanban reordering
-- =============================================================================

ALTER TABLE tasks
  ADD COLUMN position DOUBLE PRECISION NOT NULL DEFAULT 0;
