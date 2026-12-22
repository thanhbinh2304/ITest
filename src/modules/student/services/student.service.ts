import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { paginate } from 'shared/helpers';

import { StudentRepository } from '../repositories/student.repository';
import { StudentSearchDto } from '../dtos/student-search.dto';

@Injectable()
export class StudentService {
  constructor(
    private readonly studentRepo: StudentRepository,
    private readonly httpService: HttpService
  ) {}

  async getIdByAccountId(accountId: string) {
    return await this.studentRepo.findIdByAccountId(accountId);
  }

  async getStudentCodeByStudentId(studentId: string) {
    return await this.studentRepo.findStudentCodeByStudentId(studentId);
  }

  async getExistingStudentCodes(studentCodes: string[]) {
    return await this.studentRepo.findExistingStudentCodes(studentCodes);
  }

  async findAll(query: StudentSearchDto) {
    const [raw, total] = await Promise.all([this.studentRepo.findMany(query), this.studentRepo.count(query)]);

    const data = raw.map(({ account, ...student }) => ({
      ...student,
      fullName: account?.profile?.fullName ?? null,
      dateOfBirth: account?.profile?.dateOfBirth ?? null,
      gender: account?.profile?.gender ?? null
    }));

    return paginate(data, total, query);
  }
}
