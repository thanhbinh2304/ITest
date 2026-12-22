import { Module } from '@nestjs/common';
import { RedisModule } from 'modules/redis/redis.module';

import { ExamDraftService } from './services/exam-draft.service';
import { ExamDraftController } from './controllers/exam-draft.controller';

@Module({
  imports: [RedisModule],
  controllers: [ExamDraftController],
  providers: [ExamDraftService],
  exports: [ExamDraftService]
})
export class ExamDraftModule {}
