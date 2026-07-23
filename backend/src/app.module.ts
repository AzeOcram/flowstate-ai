import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseModule } from './supabase/supabase.module';
import { LlmModule } from './llm/llm.module';
import { ContextModule } from './context/context.module';
import { ProjectModule } from './project/project.module';
import { StuckModule } from './stuck/stuck.module';
import { ReviewModule } from './review/review.module';
import { NotifyModule } from './notify/notify.module';
import { KanbanModule } from './kanban/kanban.module';
import { AuthModule } from './auth/auth.module';
import { TasksModule } from './tasks/tasks.module';
import { ChatModule } from './chat/chat.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SupabaseModule,
    LlmModule,
    ContextModule,
    ProjectModule,
    StuckModule,
    ReviewModule,
    NotifyModule,
    KanbanModule,
    AuthModule,
    TasksModule,
    ChatModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
