# ITest — Hệ Thống Thi Trực Tuyến Học Viện Ngân Hàng

## 🚀 Quick Start

```bash
# Cài đặt dependencies
npm install

# Chạy migration database
npx prisma migrate dev


# Chạy development server
npm run start:dev

# Chạy production
npm run build && npm run start:prod
```

## ⚙️ Environment Variables

```bash
# KHÔNG BAO GIỜ commit file .env lên Git
# Sao chép từ .env.example và điền giá trị thực

DATABASE_URL=postgresql://user:password@localhost:5432/itest
REDIS_URL=redis://localhost:6379
JWT_SECRET=          # Tối thiểu 32 ký tự, random string
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_SECRET=
REFRESH_TOKEN_EXPIRES_IN=7d

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=

AI_FACE_CHECK_URL=   # URL service AI nhận diện khuôn mặt
BETTERSTACK_TOKEN=   # Log aggregation

RETENTION_DATE=2     # Số tháng lưu AuditLog
NODE_ENV=dev
...
```

---

## 🛠 Tech Stack

| Layer          | Technology                          |
| -------------- | ----------------------------------- |
| **Runtime**    | Node.js 20+                         |
| **Framework**  | NestJS                              |
| **Language**   | TypeScript (strict mode)            |
| **Database**   | PostgreSQL + Prisma ORM             |
| **Cache**      | Redis (AOF persistence)             |
| **Queue**      | BullMQ                              |
| **Realtime**   | SSE                                 |
| **Auth**       | Passport.js (JWT + Google OAuth)    |
| **AI**         | GPU-based Face Recognition Service  |
| **Logging**    | BetterStack + Custom AuditLog       |
| **Validation** | class-validator + class-transformer |

---

## 📁 Cấu Trúc Dự Án

```
src/
├── common/                   # Constants, enums, exception and swagger helpers
│   ├── constants/
│   ├── enums/
│   ├── exceptions/
│   └── swagger/
│
├── config/                   # Environment config
├── interceptors/             # Global/common interceptors
├── logger/                   # Logger module and service
├── middlewares/              # App middlewares
├── prompts/                  # Prompt templates
│
├── modules/
│   ├── account/
│   ├── audit-log/
│   ├── auth/                 # JWT, Google OAuth, login/logout
│   ├── cloudinary/
│   ├── course/
│   ├── department/
│   ├── exam/
│   ├── exam-attempt/
│   ├── exam-registration/
│   ├── exam-session/
│   ├── exam-session-handling/
│   ├── exam-session-teacher/
│   ├── exam-set/
│   ├── face-verification/
│   ├── gemini/
│   ├── prisma/
│   ├── profile/
│   ├── question/
│   ├── question-answer/
│   ├── queue/
│   ├── redis/
│   ├── result-grading/
│   ├── role/
│   ├── setting/
│   ├── storage/
│   ├── student/
│   ├── student-answer/
│   ├── supabase/
│   ├── teacher/
│   ├── teacher-course/
│   └── workers/
│
├── shared/
│   ├── base/
│   ├── decorators/
│   ├── helpers/
│   ├── interfaces/
│   ├── utils/
│   └── shared.module.ts
│
└── generated/
    └── prisma/               # Prisma generated types
```

---

## 🗄 Database Schema Tổng Quan

```
Role ─────────────── 1→n Account
Account ──────────── 1→1 Student
Account ──────────── 1→1 Teacher

Department ───────── 1→n Course
Department ───────── 1→n Teacher
Teacher ──────────── n↔n Course (TeacherCourse)

Course ───────────── 1→n ExamSet
Course ───────────── 1→n ExamSession (optional direct link)
ExamSet ──────────── 1→n Exam
ExamSet ──────────── 1→n ExamSession

Exam ─────────────── examSetId, status(PENDING|ACCEPTED)
Question ─────────── examId, type(SINGLE_CHOICE|TRUE_FALSE|MULTIPLE_ANSWER|FILL_IN_THE_BLANK|ESSAY)
QuestionAnswer ───── examId + questionId (unique)

ExamSession ──────── status(NOT_STARTED|IN_PROGRESS|PAUSE|FINISHED)
ExamSessionTeacher ─ examSessionId + teacherId (unique)
ExamRegistration ─── studentId + examSessionId (unique), status(REGISTERED|BLOCKED|BANNED|CANCELLED)

ExamAttempt ──────── studentId + examSessionId (unique)
                     status(IN_PROGRESS|PAUSE|COMPLETED|DISCONNECTED)
StudentAnswer ────── examAttemptId + questionId (unique)

Result ───────────── examAttemptId (unique), status(NOT_GRADED|PUBLISHED)
ResultGrading ────── resultId + teacherId + role (unique)
                     role(REVIEWER|FINAL_APPROVER)
                     status(ASSIGNED|GRADING|COMPLETED)

FraudDetail ──────── studentId + examSessionId, fraudType(FACE_MISMATCH|MULTIPLE_FACES_DETECTED|NO_FACE_DETECTED|TAB_SWITCHING|WINDOW_BLUR|IP_CHANGED|NETWORK_DISRUPTION)
AuditLog ─────────── action/entity/status(SUCCESS|FAILED|PENDING)
```

---

## 💻 Code Style

### Quy tắc đặt tên

```typescript
// ✅ Đúng — PascalCase cho class
class ExamSessionService {}

// ✅ Đúng — camelCase cho method, variable
async findExamSessionById(examSessionId: string) {}

// ✅ Đúng — SCREAMING_SNAKE_CASE cho constant
const MAX_FACE_CHECK_RETRY = 3

// ✅ Đúng — kebab-case cho file
exam-session.service.ts
exam-session.controller.ts

// ❌ Sai — Không dùng any
const data: any = {}

// ✅ Đúng — Dùng unknown hoặc type cụ thể
const data: unknown = {}
```

### Repository Pattern

```typescript
// ✅ Đúng — Repository chỉ chứa data access
// Không chứa business logic, không validate status
class ExamAttemptRepository {
  async findByStudentAndSession(studentId: string, examSessionId: string) {
    return this.prisma.examAttempt.findFirst({
      where: { studentId, examSessionId },
      include: { examSession: { select: { status: true } } }
    });
  }
}

// ✅ Đúng — Service chứa business logic
class ExamAttemptService {
  async getAttempt(studentId: string, examSessionId: string) {
    const attempt = await this.repo.findByStudentAndSession(studentId, examSessionId);

    // Business logic ở service, không phải repository
    if (!attempt) throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
    if (attempt.examSession.status !== IN_PROGRESS) {
      throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND); // Che thông tin
    }
    return attempt;
  }
}
```

### Error Handling

```typescript
// ✅ Đúng — Dùng SAFE_MESSAGES để che thông tin nhạy cảm
throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
throw new ForbiddenException(SAFE_MESSAGES.ACCESS_DENIED);

// ❌ Sai — Lộ thông tin nghiệp vụ
throw new NotFoundException('ExamSession không tồn tại');
throw new BadRequestException('Ca thi đã kết thúc');

// ✅ Đúng — Log chi tiết ở server, trả về message chung cho client
this.logger.warn(`Invalid session status: ${status} for student: ${studentId}`);
throw new NotFoundException(SAFE_MESSAGES.NOT_FOUND);
```

### AuditLog Decorator

```typescript
// ✅ Đúng — Khai báo đầy đủ entityIdParam
@AuditLog({
  entityName: 'ExamSession',
  action: 'SEAL',
  entityIdParam: 'examSessionId'  // Chỉ định rõ param nào
})
@Patch(':examSessionId/seal')
async sealExamSession(@Param('examSessionId') id: string) {}

// ✅ Đúng — Dùng AuditLogDataDiff khi cần track thay đổi
@Patch(':resultId/score')
async updateScore(
  @AuditLogDataDiff() saveDiff: AuditLogDataDiffCallback,
  @Param('resultId') resultId: string,
  @Body() dto: UpdateScoreDto
) {
  const before = await this.resultService.findById(resultId)
  const after = await this.resultService.update(resultId, dto)
  saveDiff(before, after)
  return after
}
```

---

## 🔐 Ranh Giới Bảo Mật

```
🚫 KHÔNG BAO GIỜ:
- Commit file .env, private key, secret lên Git
- Log thông tin nhạy cảm: password, token, CCCD
- Trả lỗi chi tiết về DB/business logic ra client
- Dùng SELECT * trong query production
- Tạo index mà không dùng CONCURRENTLY trong production
- Cho phép sửa câu hỏi/đáp án sau khi đề đã APPROVED

✅ LUÔN LUÔN:
- Validate input bằng class-validator ở mọi endpoint
- Dùng SAFE_MESSAGES cho error response ra client
- Verify sinh viên thuộc ca thi trước khi cho thao tác
- Verify ca thi đang IN_PROGRESS trước khi cho GV reset password SV
- Dùng Transaction khi update nhiều bảng cùng lúc
- Dùng CREATE INDEX CONCURRENTLY trong production
- Snapshot data trước khi reset (thi lại) vào AuditLog
```

---

## 🏗 Kiến Trúc Hệ Thống

### Draft Strategy (Auto-save bài làm)

```
Sinh viên chọn đáp án
    ↓
LocalStorage (tức thì) — chỉ để render UI
    ↓
Dirty flag tracking — đánh dấu câu vừa thay đổi
    ↓
API sync mỗi 15 giây — chỉ gửi delta (câu đã thay đổi)
    ↓
Redis HSET (field per questionId) — source of truth
    ↓
DB auto-save mỗi 2 phút — persistent storage

Mất mạng → UI lock (Pause) → Giám thị xử lý
Reconnect → Load từ Redis → Render lại UI
```

### Giám sát trong lúc thi

```
Heartbeat:     POST /exam/heartbeat mỗi 5 giây
Draft sync:    POST /exam/draft    mỗi 15 giây (tách riêng tránh ảnh hưởng nhau)
Tab detection: visibilitychange + blur event → WebSocket alert giám thị
AI face check: Mỗi 1 phút → BullMQ Queue → GPU worker → WebSocket alert
```

### Phân quyền Reset Password

```
Admin   → Reset password bất kỳ user nào
GV      → Chỉ reset password SV thuộc ca thi mình
         + Ca thi phải đang IN_PROGRESS
         + SV phải có ExamAttempt trong ca thi đó
SV      → Tự đổi password của mình
```

---

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

### Quy tắc Test

```typescript
// ✅ Đúng — Test happy path và edge case
describe('ExamAttemptService', () => {
  it('should throw NOT_FOUND when attempt does not exist', async () => {});
  it('should throw NOT_FOUND when session is not IN_PROGRESS', async () => {});
  // Cả 2 đều throw NOT_FOUND — không lộ thông tin cho hacker
});

// ✅ Đúng — Test validate FINAL_APPROVER unique
describe('ResultGradingService', () => {
  it('should throw when assigning second FINAL_APPROVER', async () => {});
});

// ✅ Đúng — Test AuditLog không ghi validation error
describe('AuditLogInterceptor', () => {
  it('should skip logging when error is validation error', async () => {});
  it('should log when error is 403 Forbidden', async () => {});
  it('should log when error is 500 Internal Server Error', async () => {});
});
```

---

## 🔀 Git Workflow

### Branch Naming

```bash
feature/exam-session-heartbeat
feature/ai-face-check-queue
fix/draft-sync-race-condition
fix/audit-log-validation-noise
chore/add-index-submission-answer
refactor/central-system-adapter
```

### Commit Convention

```bash
# Format: type(scope): message

feat(exam-session): add heartbeat pause mechanism
feat(face-check): integrate GPU AI service via BullMQ queue
feat(audit-log): add AuditLogDataDiff decorator
fix(draft): prevent LocalStorage sync overwrite Redis
fix(auth): hide business logic error from client response
chore(db): add composite index on exam_attempt
refactor(result-grading): separate REVIEWER and FINAL_APPROVER flow
```

### Pull Request Rules

```
✅ PR phải có mô tả rõ ràng
✅ Phải pass tất cả tests trước khi merge
✅ Không merge trực tiếp vào main
✅ Cần ít nhất 1 người review
✅ Squash commits trước khi merge
❌ Không commit .env, secret, private key
❌ Không dùng force push trên main/develop
```

---

## 📋 Trạng Thái Nghiệp Vụ

### Exam (Đề thi)

```
PENDING → ACCEPTED → (dùng để thi)

Ghi chú:
✅ Trạng thái: PENDING (chờ duyệt), ACCEPTED (được duyệt)
❌ Không có: DRAFT, SUBMITTED, REJECTED
```

### ExamSession (Ca thi)

```
NOT_STARTED → IN_PROGRESS → PAUSE ↔ IN_PROGRESS → FINISHED
(có thể tạm dừng rồi tiếp tục)
```

### Result (Kết quả)

```
NOT_GRADED → PUBLISHED 
(tự động cập nhật khi FINAL_APPROVER hoàn thành chấm)
```

### ResultGrading (Chấm tự luận)

```
ASSIGNED → GRADING → COMPLETED

REVIEWER:       Chấm xong → lưu tham khảo, không trigger gì
FINAL_APPROVER: Chấm xong → tự động update Result → PUBLISHED
```

---

## 🔍 Monitoring & Logging

| Tool            | Mục đích                            | Đối tượng  |
| --------------- | ----------------------------------- | ---------- |
| **BetterStack** | Error tracking, stack trace         | Dev/DevOps |
| **AuditLog**    | Hành động nghiệp vụ, security       | Dev/DevOps |
| **ActivityLog** | Lịch sử hoạt động ngôn ngữ tự nhiên | Admin      |

### AuditLog — Những gì KHÔNG log

```
❌ Validation error (400 với message là array)
❌ 404 Not Found thông thường
❌ GET requests thông thường
❌ Heartbeat, draft save
```

### AuditLog — Những gì PHẢI log

```
✅ 403 Forbidden — có thể là hacker thăm dò
✅ 500 Internal Server Error
✅ Seal ca thi
✅ Phân công chấm thi
✅ Reset password
✅ Duyệt/Từ chối đề thi
✅ Cho phép thi lại (kèm snapshot trạng thái)
```
