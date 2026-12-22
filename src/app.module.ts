import { EventEmitterProviderModule } from 'events/event-emitter.provider';
import { AuditLogListener } from 'events/audit-log.listener';

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';
import { SharedModule } from 'shared/shared.module';
import { AccountModule } from 'modules/account/account.module';
import { AuthModule } from 'modules/auth/auth.module';
import supabaseConfig from 'config/supabase.config';
import { StorageModule } from 'modules/storage/storage.module';
import { ExamSetModule } from 'modules/exam-set/exam-set.module';
import { ExamModule } from 'modules/exam/exam.module';
import { GeminiModule } from 'modules/gemini/gemini.module';
import { CloudinaryModule } from 'modules/cloudinary/cloudinary.module';
import { RoleModule } from 'modules/role/role.module';
import { StudentModule } from 'modules/student/student.module';
import { TeacherModule } from 'modules/teacher/teacher.module';
import { ExamSessionModule } from 'modules/exam-session/exam-session.module';
import { RedisModule } from 'modules/redis/redis.module';
import { defaultQueueRegisterOptions } from 'config';
import { QuestionAnswerModule } from 'modules/question-answer/question-answer.module';
import { WorkerModule } from 'modules/workers/worker.module';
import { ProfileModule } from 'modules/profile/profile.module';
import { ExamRegistrationModule } from 'modules/exam-registration/exam-registration.module';
import { CourseModule } from 'modules/course/course.module';
import { ExamSessionTeacherModule } from 'modules/exam-session-teacher/exam-session-teacher.module';
import { ResultGradingModule } from 'modules/result-grading/result-grading.module';
import { ExamSessionHandlingModule } from 'modules/exam-session-handling/exam-session-handling.module';
import { FraudDetailModule } from 'modules/fraud-detail/fraud-detail.module';
import { DepartmentModule } from 'modules/department/department.module';
import { SettingModule } from 'modules/setting/setting.module';
import { TeacherCourseModule } from 'modules/teacher-course/teacher-course.module';
import { ResultModule } from 'modules/result/result.module';
import { AppController } from 'app.controller';
import { AppService } from 'app.service';
import { TaskModule } from 'modules/task/task.module';

@Module({
  imports: [
    EventEmitterProviderModule,
    AccountModule,
    AuthModule,
    BullModule.forRoot(defaultQueueRegisterOptions),
    CloudinaryModule,
    CourseModule,
    TaskModule,
    WorkerModule,
    ExamModule,
    ExamSetModule,
    ExamSessionModule,
    ExamRegistrationModule,
    ExamSessionTeacherModule,
    ExamSessionHandlingModule,
    FraudDetailModule,
    ProfileModule,
    GeminiModule,
    TeacherModule,
    TeacherCourseModule,
    RoleModule,
    ResultModule,
    ResultGradingModule,
    SharedModule,
    StorageModule,
    StudentModule,
    RedisModule,
    DepartmentModule,
    SettingModule,
    QuestionAnswerModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [supabaseConfig]
    })
  ],
  controllers: [AppController],
  providers: [AppService]
})
export class AppModule {}
