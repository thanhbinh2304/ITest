import { Module } from '@nestjs/common';
import { TeacherModule } from 'modules/teacher/teacher.module';

import { ExamSessionTeacherService } from './services/exam-session-teacher.service';
import { ExamSessionTeacherController } from './controllers/exam-session-teacher.controller';
import { ExamSessionTeacherRepository } from './repositories/exam-session-teacher.repository';

@Module({
  imports: [TeacherModule],
  controllers: [ExamSessionTeacherController],
  providers: [ExamSessionTeacherService, ExamSessionTeacherRepository],
  exports: [ExamSessionTeacherService]
})
export class ExamSessionTeacherModule {}
