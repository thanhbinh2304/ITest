/* eslint-disable @typescript-eslint/no-explicit-any */
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';

export interface TrimOptions {
  /**
   * Có trim query parameters không
   * @default false
   */
  trimQuery?: boolean;

  /**
   * Có trim params không (route params như :id)
   * @default false
   */
  trimParams?: boolean;

  /**
   * Danh sách fields không trim (sensitive data)
   * @default []
   */
  excludeFields?: string[];

  /**
   * Có trim empty string thành null không
   * @default false
   */
  emptyStringToNull?: boolean;
}

@Injectable()
export class TrimInterceptor implements NestInterceptor {
  constructor(private readonly options: TrimOptions = {}) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();

    // Trim body
    if (request.body) {
      request.body = this.trimData(request.body);
    }

    // Trim query parameters
    if (this.options.trimQuery && request.query) {
      request.query = this.trimData(request.query);
    }

    // Trim route params
    if (this.options.trimParams && request.params) {
      request.params = this.trimData(request.params);
    }

    return next.handle();
  }

  private trimData(data: any, currentPath: string = ''): any {
    if (data === null || data === undefined) {
      return data;
    }

    if (typeof data === 'string') {
      // Check if field is in exclude list
      if (this.options.excludeFields?.includes(currentPath)) {
        return data;
      }

      const trimmed = data.trim();

      // Convert empty string to null if option enabled
      if (this.options.emptyStringToNull && trimmed === '') {
        return null;
      }

      return trimmed;
    }

    if (Array.isArray(data)) {
      return data.map((item, index) => this.trimData(item, `${currentPath}[${index}]`));
    }

    if (typeof data === 'object') {
      // Giữ nguyên các kiểu đặc biệt
      if (data instanceof Date || Buffer.isBuffer(data)) return data;

      const trimmed: any = {};
      // Dùng Object.keys để lấy own properties (an toàn với null prototype)
      for (const key of Object.keys(data as Record<string, any>)) {
        const fieldPath = currentPath ? `${currentPath}.${key}` : key;
        trimmed[key] = this.trimData((data as any)[key], fieldPath);
      }
      return trimmed;
    }

    return data;
  }
}
