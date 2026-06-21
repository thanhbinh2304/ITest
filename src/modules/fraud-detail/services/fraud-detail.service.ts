import { Injectable, NotFoundException } from '@nestjs/common';
import { paginate } from 'shared/helpers';

import { FraudDetailRepository, FraudDetailWithStudent } from '../repositories/fraud-detail.repository';
import { CreateFraudDetailDto, FraudDetailResponseDto, FraudDetailSearchDto } from '../dtos';

@Injectable()
export class FraudDetailService {
  constructor(private readonly fraudDetailRepo: FraudDetailRepository) {}

  async create(fraudDetailDto: CreateFraudDetailDto) {
    return this.fraudDetailRepo.create(fraudDetailDto);
  }

  async findAll(query: FraudDetailSearchDto) {
    const [data, total] = await Promise.all([
      this.fraudDetailRepo.findManyWithSearch(query),
      this.fraudDetailRepo.countWithSearch(query)
    ]);

    const mapped = data.map((item) => this.toResponse(item));

    return paginate(mapped, total, query);
  }

  async findById(fraudDetailId: string) {
    const detail = await this.fraudDetailRepo.findByIdWithStudent(fraudDetailId);

    if (!detail) {
      throw new NotFoundException('Fraud detail not found');
    }

    return this.toResponse(detail);
  }

  private toResponse(detail: FraudDetailWithStudent): FraudDetailResponseDto {
    return {
      fraudDetailId: detail.fraudDetailId,
      examAttemptId: detail.examAttemptId,
      examSessionId: detail.examAttempt?.examSessionId ?? null,
      examSessionCode: detail.examAttempt?.examSession?.examSessionCode ?? null,
      fraudType: detail.fraudType,
      occurredAt: detail.occurredAt,
      fullName: detail.examAttempt?.student?.account?.profile?.fullName ?? null,
      studentCode: detail.examAttempt?.student?.studentCode ?? null
    };
  }
}
