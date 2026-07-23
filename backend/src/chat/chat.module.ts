import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { LlmModule } from '../llm/llm.module';
import { SupabaseModule } from '../supabase/supabase.module';
import { ProjectModule } from '../project/project.module';
import { StuckModule } from '../stuck/stuck.module';

@Module({
  imports: [LlmModule, SupabaseModule, ProjectModule, StuckModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
