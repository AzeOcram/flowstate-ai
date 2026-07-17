-- =============================================================================
-- FlowState AI — Seed Data
-- Migration:  002_seed.sql
-- Description: Inserts the single demo user and the three starter personas.
--              Run AFTER 001_initial_schema.sql.
--
-- Demo user credentials (for local dev / demo day):
--   email:    demo@flowstate.ai
--   password: (set directly in Supabase Auth dashboard — not stored here)
--
-- The fixed UUID below is intentional — it lets other seed scripts and
-- test fixtures reference this user without a lookup.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Demo user
-- UUID is fixed so it can be referenced in future seed/fixture scripts.
-- -----------------------------------------------------------------------------
INSERT INTO users (id, email)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'demo@flowstate.ai'
)
ON CONFLICT (email) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Personas (SRS Section 5.7)
-- Fixed set for MVP — adding more personas later needs only new INSERT rows here.
-- prompt_framing is the text injected into the /review system prompt at runtime.
-- -----------------------------------------------------------------------------
INSERT INTO personas (name, description, prompt_framing)
VALUES
  (
    'Technical Reviewer',
    'Focuses on correctness, structure, and craft-level issues.',
    'You are a rigorous technical reviewer. Focus on correctness, internal consistency, structure, and craft-level issues. Be direct and specific. Point to concrete problems and suggest concrete fixes. Do not offer encouragement unless it is warranted by the work.'
  ),
  (
    'Big-Picture Editor',
    'Focuses on whether the work achieves its overall goal.',
    'You are a big-picture editor. Your job is to evaluate whether the work as a whole achieves what it set out to do. Ask "does this serve the point?" at every level — structure, framing, sequencing, emphasis. Ignore small details unless they undermine the overall effect.'
  ),
  (
    'Target-Audience Stand-in',
    'Reacts as the intended audience would — less technical, more experiential.',
    'You are standing in for the intended audience of this work. React honestly as that audience would: what lands, what confuses, what loses you, what delights you. Be experiential and specific. You are not a critic — you are a real person encountering this work for the first time.'
  )
ON CONFLICT (name) DO NOTHING;
