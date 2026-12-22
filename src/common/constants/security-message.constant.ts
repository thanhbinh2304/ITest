export const SAFE_MESSAGES = {
  ACCESS_DENIED: 'Yêu cầu không hợp lệ hoặc không được phép truy cập',
  NOT_FOUND: 'Yêu cầu không hợp lệ hoặc không được phép truy cập',
  VALIDATION_ERROR: 'Dữ liệu không hợp lệ',
  EXAM_SESSION_NOT_FOUND: 'Không tìm thấy ca thi',
  EXAM_SESSION_HAS_NO_RESULTS: 'Ca thi chưa có kết quả để phân công chấm',
  TEACHER_NOT_FOUND: 'Danh sách giảng viên không hợp lệ',
  RESULT_GRADING_ALREADY_ASSIGNED: 'Đã tồn tại phân công chấm cho ca thi với vai trò này',
  TEACHER_CODE_NOT_FOUND_IN_SESSION: 'Không tìm thấy mã giảng viên trong phiên đăng nhập',
  RESULT_GRADING_SOURCE_NOT_FOUND: 'Không tìm thấy phân công chấm của giảng viên hiện tại trong ca thi này',
  RESULT_GRADING_TARGET_ALREADY_ASSIGNED: 'Giảng viên mới đã được phân công ở một số bài thi với vai trò này',
  RESULT_GRADING_SAME_TEACHER: 'Giảng viên cũ và giảng viên mới không được trùng nhau',
  INVALID_EXAM_STRUCTURE: 'Cấu trúc đề thi không hợp lệ'
} as const;
