import { Injectable, Logger } from '@nestjs/common';
import { RoleService } from 'modules/role/services/role.service';
import { IAccountRequest } from 'shared/interfaces';
import { paginate } from 'shared/helpers';

import { ExamSetRepository } from '../repositories/exam-set.repository';
import { CreateExamSetDto, UpdateExamSetDto } from '../dtos';
import { ExamSetSearchDto } from '../dtos/exam-set-search.dto';

@Injectable()
export class ExamSetService {
  private readonly logger = new Logger(ExamSetService.name);

  constructor(
    private readonly examSetRepo: ExamSetRepository,
    private readonly roleService: RoleService
  ) {}

  async create(examSetDto: CreateExamSetDto, accountInfo: Partial<IAccountRequest>) {
    // Bảng exam_sets không còn cột status (ExamSetStatus đã bị bỏ khỏi schema) nên không truyền status khi tạo
    return await this.examSetRepo.create(examSetDto, accountInfo.accountId!);
  }

  async update(examSetId: string, examSetDto: UpdateExamSetDto) {
    return await this.examSetRepo.update(examSetId, examSetDto);
  }

  async findById(examSetId: string) {
    return await this.examSetRepo.findById(examSetId);
  }

  async findByIds(examSetIds: string[]) {
    return await this.examSetRepo.findByIds(examSetIds);
  }

  async softDelete(examSetId: string) {
    return await this.examSetRepo.softDelete(examSetId);
  }

  async findAll(query: ExamSetSearchDto) {
    const [data, total] = await Promise.all([this.examSetRepo.findMany(query), this.examSetRepo.count(query)]);

    return paginate(data, total, query);
  }
}
