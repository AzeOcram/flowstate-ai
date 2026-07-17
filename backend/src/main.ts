import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: [
      'http://localhost:5173', // Vite dev server
      process.env.FRONTEND_URL ?? '', // Render production URL (set via env)
    ].filter(Boolean),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  // Health check endpoint — used by Render and CI to verify the service is up
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get(
    '/health',
    (_req: unknown, res: { json: (v: unknown) => void }) => {
      res.json({ status: 'ok' });
    },
  );

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`FlowState AI backend running on port ${port}`);
}

void bootstrap();
