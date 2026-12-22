import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { StudentService } from './services/student.service';
import { StudentController } from './controllers/student.controller';
import { StudentRepository } from './repositories/student.repository';

@Module({
  imports: [HttpModule],
  controllers: [StudentController],
  providers: [StudentService, StudentRepository],
  exports: [StudentService]
})
export class StudentModule {}
