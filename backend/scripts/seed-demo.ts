import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  console.log('Seeding demo project...');

  // Create demo project
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .insert({
      user_id: '00000000-0000-0000-0000-000000000001',
      name: 'Demo Hackathon Project',
      branch_type: 'new',
    })
    .select('id')
    .single();

  if (projectError) throw projectError;
  const projectId = project.id;
  console.log(`Created project ${projectId}`);

  // Create some tasks
  const tasks = [
    {
      title: 'Setup Repo',
      column: 'done',
      category: 'Planning',
      progress: 100,
    },
    { title: 'Write PRD', column: 'done', category: 'Writing', progress: 100 },
    {
      title: 'Design DB Schema',
      column: 'done',
      category: 'Planning',
      progress: 100,
    },
    {
      title: 'Build Frontend MVP',
      column: 'stuck',
      category: 'Writing',
      progress: 45,
    },
    {
      title: 'Build Backend MVP',
      column: 'in_progress',
      category: 'Writing',
      progress: 60,
    },
    { title: 'Launch', column: 'todo', category: 'Reviewing', progress: 0 },
  ];

  for (const t of tasks) {
    let diagnosisSessionId = null;

    if (t.column === 'stuck') {
      const { data: session } = await supabase
        .from('diagnosis_sessions')
        .insert({
          project_id: projectId,
          questions_asked: ['What is the hardest part?'],
          answers: ['I dont know React'],
          block_type: 'overwhelm',
          response_given: 'Take a break and watch a tutorial.',
        })
        .select('id')
        .single();
      if (session) diagnosisSessionId = session.id;
    }

    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .insert({
        project_id: projectId,
        title: t.title,
        description: `Description for ${t.title}`,
        column: t.column,
        created_by_command: 'manual',
        category: t.category,
        progress: t.progress,
        diagnosis_session_id: diagnosisSessionId,
      })
      .select('id')
      .single();

    if (taskError) throw taskError;
    const taskId = task.id;

    // Insert fake history to show patterns
    await supabase.from('task_history').insert([
      { task_id: taskId, from_column: null, to_column: 'todo' },
      { task_id: taskId, from_column: 'todo', to_column: 'in_progress' },
      ...(t.column === 'done'
        ? [{ task_id: taskId, from_column: 'in_progress', to_column: 'done' }]
        : []),
      ...(t.column === 'stuck'
        ? [
            {
              task_id: taskId,
              from_column: 'in_progress',
              to_column: 'stuck',
            },
          ]
        : []),
    ]);
  }

  console.log('Demo seed completed successfully.');
}

main().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
