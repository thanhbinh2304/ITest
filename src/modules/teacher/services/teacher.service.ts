import { Injectable } from '@nestjs/common';

import { TeacherRepository } from '../repositories/teacher.repository';
import { UpdateTeacherDto } from '../dtos';

@Injectable()
export class TeacherService {
  constructor(private readonly teacherRepo: TeacherRepository) {}

  async update(teacherId: string, teacherDto: UpdateTeacherDto) {
    return await this.teacherRepo.update(teacherId, teacherDto);
  }

  async findById(teacherId: string) {
    return await this.teacherRepo.findById(teacherId);
  }

  async findAll() {
    const raw = await this.teacherRepo.findAll();

    return raw.map(({ account, ...teacher }) => ({
      ...teacher,
      fullName: account?.profile?.fullName ?? null
    }));
  }

  async findTeacherIdByAccountId(accountId: string) {
    return this.teacherRepo.findTeacherIdByAccountId(accountId);
  }

  async getIdByAccountId(accountId: string) {
    return await this.teacherRepo.findIdByAccountId(accountId);
  }

  async getExistingTeacherCodes(teacherCodes: string[]) {
    return await this.teacherRepo.findExistingTeacherCode(teacherCodes);
  }
}
