import { Module } from '@nestjs/common';
import { StuckController } from './stuck.controller';
import { StuckService } from './stuck.service';

@Module({
  controllers: [StuckController],
  providers: [StuckService],
})
export class StuckModule {}
