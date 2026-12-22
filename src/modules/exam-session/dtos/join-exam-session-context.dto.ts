/**
 * Context chứa tất cả thông tin request khi student join exam session
 * Dễ mở rộng: thêm userAgent, timestamp, deviceInfo, etc. sau này mà không cần thay đổi signature
 */
export interface JoinExamSessionContextDto {
  // Account info
  accountId: string;
  numberCode: string;

  // Network info
  ip: string;

  // Có thể mở rộng thêm:
  // timestamp?: Date;
  // deviceId?: string;
  // country?: string;
  // browser?: string;
}
