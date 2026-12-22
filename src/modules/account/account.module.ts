import { Module } from '@nestjs/common';
import { RoleModule } from 'modules/role/role.module';
import { StudentModule } from 'modules/student/student.module';
import { TeacherModule } from 'modules/teacher/teacher.module';
import { ExamRegistrationModule } from 'modules/exam-registration/exam-registration.module';
import { ExamSessionTeacherModule } from 'modules/exam-session-teacher/exam-session-teacher.module';

import { AccountService } from './services/account.service';
import { AccountController } from './controllers/account.controller';
import { AccountRepository } from './repositories/account.repository';

@Module({
  imports: [RoleModule, StudentModule, TeacherModule, ExamRegistrationModule, ExamSessionTeacherModule],
  controllers: [AccountController],
  providers: [AccountService, AccountRepository],
  exports: [AccountService]
})
export class AccountModule {}
