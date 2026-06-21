import { BadRequestException, Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import FormData from 'form-data';
import { AppConfig } from 'common/constants';
import { CustomLogger } from 'logger/logger.service';

@Injectable()
export class FaceVerificationService {
  constructor(
    private readonly httpService: HttpService,
    private readonly logger: CustomLogger
  ) {
    this.logger.setContext(FaceVerificationService.name);
  }

  async verifyFace(
    file: Express.Multer.File,
    storedEmbedding: number[],
    options?: {
      tolerance?: number;
    }
  ): Promise<{
    match: boolean;
    accuracy: number;
    distance: number;
    tolerance: number;
    message: string;
    status: string;
  }> {
    if (!file?.buffer) {
      throw new BadRequestException('Invalid image file');
    }

    try {
      const { success, matched, accuracy, distance, tolerance, message, status } = await this.compareFaceEmbedding(
        file,
        storedEmbedding,
        options
      );

      if (!success) {
        throw new BadRequestException(String(message || 'Face verification failed'));
      }

      return {
        match: Boolean(matched),
        accuracy: Number(accuracy),
        distance: Number(distance),
        tolerance: Number(tolerance),
        status: String(status),
        message: String(message || 'Face verification success')
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      const status = error?.response?.status;
      if (status === 400 || status === 422) {
        throw new BadRequestException(
          error?.response?.data?.message || error?.response?.data?.detail || 'API validation error'
        );
      }

      this.logger.error(`Face verification failed: ${error?.message}`, error);

      if (error?.response?.data?.message) {
        throw new BadRequestException(error.response.data.message);
      }

      throw new BadRequestException('Failed to verify face with AI service');
    }
  }

  private async compareFaceEmbedding(
    file: Express.Multer.File,
    storedEmbedding: number[],
    options?: {
      tolerance?: number;
    }
  ): Promise<Record<string, unknown>> {
    const formData = new FormData();

    formData.append('image', file.buffer, {
      filename: file.originalname || 'face.jpg',
      contentType: file.mimetype || 'image/jpeg'
    });

    const requestData: {
      registered_embedding: number[];
      tolerance?: number;
    } = {
      registered_embedding: storedEmbedding
    };

    if (options?.tolerance !== undefined) {
      requestData.tolerance = options.tolerance;
    }

    formData.append('request_data', JSON.stringify(requestData));

    const response = await firstValueFrom(
      this.httpService.post(`${AppConfig.DOMAIN.API_PY}/api/embedding/compare`, formData, {
        headers: {
          ...formData.getHeaders()
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity
      })
    );

    return (response.data ?? {}) as Record<string, unknown>;
  }
}
