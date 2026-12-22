import { Module } from '@nestjs/common';
import { CloudinaryModule } from 'modules/cloudinary/cloudinary.module';
import { ProfileModule } from 'modules/profile/profile.module';
import { ExamModule } from 'modules/exam/exam.module';
import { StorageModule } from 'modules/storage/storage.module';

import { TaskService } from './task.service';
import { TaskController } from './task.controller';

@Module({
  imports: [CloudinaryModule, ProfileModule, ExamModule, StorageModule],
  controllers: [TaskController],
  providers: [TaskService]
})
export class TaskModule {}
