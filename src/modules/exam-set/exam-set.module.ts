import { Module } from '@nestjs/common';
import { RoleModule } from 'modules/role/role.module';

import { ExamSetService } from './services/exam-set.service';
import { ExamSetController } from './controllers/exam-set.controller';
import { ExamSetRepository } from './repositories/exam-set.repository';

@Module({
  imports: [RoleModule],
  controllers: [ExamSetController],
  providers: [ExamSetService, ExamSetRepository],
  exports: [ExamSetService]
})
export class ExamSetModule {}
