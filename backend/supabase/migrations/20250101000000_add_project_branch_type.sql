-- =============================================================================
-- FlowState AI — Add Project Branch Type
-- Description: Adds branch_type to projects for demo seed compatibility.
-- =============================================================================

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS branch_type VARCHAR;
