/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AppConfig } from 'common/constants';
import { CustomLogger } from 'logger/logger.service';

import { ProfileRepository } from '../repositories/profile.repository';
import { UpdateProfileDto } from '../dtos';

@Injectable()
export class ProfileService {
  constructor(
    private readonly profileRepo: ProfileRepository,
    private readonly logger: CustomLogger,
    private readonly httpService: HttpService
  ) {}

  async updateByAccountId(accountId: string, profileDto: UpdateProfileDto) {
    // Lấy dữ liệu cũ
    const oldProfile = await this.profileRepo.findByAccountId(accountId);

    // So sánh: nếu avatar khác ảnh cũ → mới embedding
    if (profileDto.avatar && profileDto.avatar !== oldProfile?.avatar) {
      const embedding = await this.extractFaceEmbedding(profileDto.avatar);
      if (embedding) {
        profileDto = { ...profileDto, faceEmbedding: embedding };
      }
    }

    return await this.profileRepo.updateByAccountId(accountId, profileDto);
  }

  private async extractFaceEmbedding(imageUrl: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(`${AppConfig.DOMAIN.API_PY}/api/embedding/extract-from-url`, { image_url: imageUrl })
      );

      return response.data?.embedding || response.data;
    } catch (error: any) {
      this.logger.error(`Đã xảy ra lỗi: ${error.message}`, error.stack, ProfileService.name, {
        imageUrl
      });
      throw new HttpException('Failed to extract face embedding from image', HttpStatus.BAD_REQUEST);
    }
  }

  async getFaceEmbeddingByAccountId(accountId: string) {
    return await this.profileRepo.findFaceEmbeddingByAccountId(accountId);
  }

  async getProfileByAccountId(accountId: string) {
    const profile = await this.profileRepo.findDetailByAccountId(accountId);
    if (!profile) {
      throw new HttpException('Profile not found', HttpStatus.NOT_FOUND);
    }
    return profile;
  }

  async getAllPublicIds() {
    return this.profileRepo.getAllPublicIds();
  }
}
