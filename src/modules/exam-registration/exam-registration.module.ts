import { forwardRef, Module } from '@nestjs/common';
import { ExamSessionModule } from 'modules/exam-session/exam-session.module';
import { StudentModule } from 'modules/student/student.module';

import { ExamRegistrationController } from './controllers/exam-registration.controller';
import { ExamRegistrationService } from './services/exam-registration.service';
import { ExamRegistrationRepository } from './repositories/exam-registration.repository';

@Module({
  imports: [forwardRef(() => ExamSessionModule), forwardRef(() => StudentModule)],
  controllers: [ExamRegistrationController],
  providers: [ExamRegistrationService, ExamRegistrationRepository],
  exports: [ExamRegistrationService]
})
export class ExamRegistrationModule {}
