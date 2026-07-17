# Supabase Migrations

All SQL migrations for FlowState AI live here. They are numbered sequentially and must be applied in order.

## Files

| File                     | Description                            |
| ------------------------ | -------------------------------------- |
| `001_initial_schema.sql` | Creates all 7 tables + indexes         |
| `002_seed.sql`           | Inserts demo user + 3 starter personas |

## How to Apply

### Via Supabase SQL Editor (simplest)

1. Open your Supabase project → **SQL Editor**.
2. Paste and run `001_initial_schema.sql`.
3. Paste and run `002_seed.sql`.

### Via Supabase CLI (recommended for the team)

```bash
# Install CLI (once)
npm install -g supabase

# Link to your project (once — needs project ref from Supabase dashboard)
supabase link --project-ref <your-project-ref>

# Push all migrations
supabase db push
```

## Rules

- **Never edit an applied migration.** If you need to change the schema, create a new numbered file (e.g. `003_add_column.sql`).
- **`task_history` is append-only.** No `UPDATE` or `DELETE` should ever target this table. This is enforced by convention — a Postgres rule or trigger can be added later if needed.
- **Persona data lives in `002_seed.sql`.** Adding a new persona = add a new `INSERT` row in a new migration file; do not edit `002_seed.sql` after it has been applied.

## Demo User

| Field    | Value                                              |
| -------- | -------------------------------------------------- |
| `id`     | `00000000-0000-0000-0000-000000000001`             |
| `email`  | `demo@flowstate.ai`                                |
| Password | Set in Supabase Auth dashboard (not stored in SQL) |

This fixed UUID is intentional — test fixtures and seed scripts can reference it without a lookup.
