import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RESPONSE_MESSAGE } from 'common/decorators/customize';

const SENSITIVE_KEYS = new Set(['password']);

/** Bỏ các trường nhạy cảm (mật khẩu đã băm) khỏi mọi phản hồi API. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function stripSensitive(value: any, depth = 0): any {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripSensitive(item, depth + 1));
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out: Record<string, any> = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key)) continue;
    out[key] = stripSensitive(item, depth + 1);
  }
  return out;
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    // Lấy message từ decorator @ResponseMessage()
    const message = this.reflector.get<string>(RESPONSE_MESSAGE, context.getHandler());

    const ctx = context.switchToHttp();
    const response = ctx.getResponse();
    const statusCode = response.statusCode;

    return next.handle().pipe(
      map((data) => {
        return {
          success: true,
          statusCode,
          message: message || 'Thành công',
          data: stripSensitive(data?.data ?? data ?? null),
          meta: data?.meta ?? {}
        };
      })
    );
  }
}
