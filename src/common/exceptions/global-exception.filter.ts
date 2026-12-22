import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { env } from 'config';
import { Request, Response } from 'express';
import { Prisma } from 'generated/prisma/client';
import { CustomLogger } from 'logger/logger.service';
import { ApiResponse } from 'shared/interfaces/api-response.interface';
import { SAFE_MESSAGES } from 'common/constants';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: CustomLogger) {
    logger.setContext(GlobalExceptionFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    let status: number;
    let messageKey: string;
    let details: unknown = null;

    // Xử lý Prisma errors
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          status = HttpStatus.CONFLICT;
          messageKey = 'Dữ liệu đã tồn tại';
          details = { field: exception.meta?.target };
          break;
        case 'P2025':
          status = HttpStatus.NOT_FOUND;
          messageKey = 'Không tìm thấy dữ liệu';
          break;
        case 'P2003':
          status = HttpStatus.BAD_REQUEST;
          messageKey = 'Dữ liệu liên quan không tồn tại';
          break;
        default:
          status = HttpStatus.INTERNAL_SERVER_ERROR;
          messageKey = 'Database error';
          details = env.PROJECT_STAGE === 'dev' ? exception.message : null;
      }
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      messageKey = 'Dữ liệu không hợp lệ';
      details = env.PROJECT_STAGE === 'dev' ? exception.message : null;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        messageKey = exceptionResponse || this.getMessageKeyFromStatus(status);
      } else if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as Record<string, unknown>;
        // Xử lý thông báo từ class-validator
        if (Array.isArray(responseObj.message)) {
          messageKey = responseObj.message[0]; // Chỉ gửi thông báo đầu tiên
        } else {
          messageKey =
            (typeof responseObj.message === 'string' ? responseObj.message : null) ||
            (typeof responseObj.response === 'string' ? responseObj.response : null) ||
            this.getMessageKeyFromStatus(status);
        }
        details = responseObj.details || null;
      } else {
        messageKey = this.getMessageKeyFromStatus(status);
      }
      // Guard từ chối (RolesGuard trả false) → thông báo mặc định tiếng Anh của Nest; dùng thông báo an toàn chung
      if (status === HttpStatus.FORBIDDEN && messageKey === 'Forbidden resource') {
        messageKey = SAFE_MESSAGES.ACCESS_DENIED;
      }
    } else if (exception instanceof Error) {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      messageKey = 'Internal server error';
      details = env.PROJECT_STAGE === 'dev' ? exception.message : null;
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      messageKey = 'Internal server error';
    }

    const errorResponse: ApiResponse<unknown> = {
      success: false,
      message: messageKey,
      data: details
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} - ${status} - ${messageKey}`,
        exception instanceof Error ? exception.stack : exception
      );
    } else {
      this.logger.debug(
        `${request.method} ${request.url} - ${status} - ${messageKey}`,
        exception instanceof Error ? exception.stack : exception
      );
    }

    response.status(status).json(errorResponse);
  }

  private getMessageKeyFromStatus(status: HttpStatus): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'Bad request';
      case HttpStatus.UNAUTHORIZED:
        return 'Unauthorized';
      case HttpStatus.FORBIDDEN:
        return 'Forbidden';
      case HttpStatus.NOT_FOUND:
        return 'Resource not found';
      case HttpStatus.CONFLICT:
        return 'Conflict occurred';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'Validation error';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'Service unavailable';
      default:
        return 'Internal server error';
    }
  }
}
