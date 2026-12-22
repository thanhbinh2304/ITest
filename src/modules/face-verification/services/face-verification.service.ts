import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import FormData from 'form-data';
import { AppConfig } from 'common/constants';
import { CustomLogger } from 'logger/logger.service';

const AI_TIMEOUT_MS = 30_000;
// Lần thử thứ 2, 3 chờ 2s, 4s. Không thử lại khi timeout: thêm 30s nữa chỉ làm thí sinh chờ lâu hơn.
const RETRY_DELAYS_MS = [2_000, 4_000];
const TRANSIENT_STATUSES = [502, 503, 504];
const TRANSIENT_CODES = ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT'];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isTransientError = (error: any) =>
  TRANSIENT_STATUSES.includes(error?.response?.status) || (!error?.response && TRANSIENT_CODES.includes(error?.code));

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

      // Không log cả object lỗi axios: nó chứa trang HTML lỗi ~200KB và form-data gửi đi
      this.logger.error(`Face verification failed: status=${status ?? error?.code ?? 'n/a'} ${error?.message}`);

      // Dịch vụ AI sập/đang khởi động (Render free ngủ ~60s) hoặc không kết nối được -> 503, không phải lỗi của thí sinh
      if (!status || status >= 500) {
        throw new ServiceUnavailableException(
          'Hệ thống xác thực khuôn mặt đang tạm thời gián đoạn, vui lòng thử lại sau ít phút'
        );
      }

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
    const requestData: {
      registered_embedding: number[];
      tolerance?: number;
    } = {
      registered_embedding: storedEmbedding
    };

    if (options?.tolerance !== undefined) {
      requestData.tolerance = options.tolerance;
    }

    for (let attempt = 0; ; attempt++) {
      // FormData là stream dùng một lần -> phải tạo lại cho mỗi lần thử
      const formData = new FormData();
      formData.append('image', file.buffer, {
        filename: file.originalname || 'face.jpg',
        contentType: file.mimetype || 'image/jpeg'
      });
      formData.append('request_data', JSON.stringify(requestData));

      try {
        const response = await firstValueFrom(
          this.httpService.post(`${AppConfig.DOMAIN.API_PY}/api/embedding/compare`, formData, {
            headers: {
              ...formData.getHeaders()
            },
            timeout: AI_TIMEOUT_MS,
            maxBodyLength: Infinity,
            maxContentLength: Infinity
          })
        );

        return (response.data ?? {}) as Record<string, unknown>;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        if (attempt >= RETRY_DELAYS_MS.length || !isTransientError(error)) throw error;
        this.logger.warn(
          `Face AI transient error (status=${error?.response?.status ?? error?.code}), retry ${attempt + 1}/${RETRY_DELAYS_MS.length}`
        );
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
      }
    }
  }
}
