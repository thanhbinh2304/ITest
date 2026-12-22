import { Injectable } from '@nestjs/common';

import { PartRepository } from '../repositories/part.repository';

@Injectable()
export class PartService {
  constructor(private readonly partRepo: PartRepository) {}

  async findManyByExamId(examId: string) {
    return await this.partRepo.findManyByExamId(examId);
  }

  async findManyByExamIds(examIds: string[]) {
    return await this.partRepo.findManyByExamIds(examIds);
  }

  async findPartIdsByExamId(examId: string) {
    return await this.partRepo.findPartIdsByExamId(examId);
  }

  async findPartIdsByExamIds(examIds: string[]) {
    return await this.partRepo.findPartIdsByExamIds(examIds);
  }
}
