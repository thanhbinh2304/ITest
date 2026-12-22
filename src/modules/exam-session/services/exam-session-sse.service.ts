import { Injectable } from '@nestjs/common';
import { ExamAttemptStatus, ExamSessionStatus, ProctoringHandleType } from 'generated/prisma/enums';
import { Subject, Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';

export interface ExamSessionEvent {
  examSessionId: string;
  type:
    | 'STUDENT_JOINED'
    | 'STUDENT_SUBMITTED'
    | 'STUDENT_VIOLATION'
    | 'SESSION_STATUS_CHANGED'
    | 'TIME_WARNING'
    | 'RETAKE_GRANTED'
    | 'ATTEMPT_PAUSED'
    | 'ATTEMPT_RESUMED'
    | 'ATTEMPT_DISCONNECTED'
    | 'TEACHER_COLLECTED'
    | ProctoringHandleType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  timestamp: Date;
}

interface SessionState {
  subject: Subject<ExamSessionEvent>;
  subscriberCount: number;
}

@Injectable()
export class ExamSessionSseService {
  /**
   * Teacher channel — key: examSessionId
   * Nhận tất cả events của ca thi (student joined, violation, submit, ...)
   */
  private sessions = new Map<string, SessionState>();

  /**
   * Student channel — key: `${examSessionId}:${studentId}`
   * Nhận events chỉ dành riêng cho từng student (proctoring handle, retake, ...)
   */
  private studentChannels = new Map<string, SessionState>();

  // ─────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────

  private studentKey(examSessionId: string, studentId: string): string {
    return `${examSessionId}:${studentId}`;
  }

  private getOrCreateFromMap(map: Map<string, SessionState>, key: string): SessionState {
    if (!map.has(key)) {
      map.set(key, {
        subject: new Subject<ExamSessionEvent>(),
        subscriberCount: 0
      });
    }
    return map.get(key)!;
  }

  private buildSubscription(
    map: Map<string, SessionState>,
    key: string,
    logLabel: string
  ): Observable<ExamSessionEvent> {
    const state = this.getOrCreateFromMap(map, key);
    state.subscriberCount++;

    console.log(`[SSE] Connected | ${logLabel} | subscribers: ${state.subscriberCount}`);

    return state.subject.asObservable().pipe(
      finalize(() => {
        state.subscriberCount--;
        console.log(`[SSE] Disconnected | ${logLabel} | remaining: ${state.subscriberCount}`);

        if (state.subscriberCount === 0) {
          map.delete(key);
          console.log(`[SSE] Removed from memory: ${logLabel}`);
        }
      })
    );
  }

  // ─────────────────────────────────────────────
  // Subscribe
  // ─────────────────────────────────────────────

  /**
   * Teacher subscribe — nhận toàn bộ events của ca thi.
   */
  subscribeToSession(examSessionId: string): Observable<ExamSessionEvent> {
    return this.buildSubscription(this.sessions, examSessionId, `session:${examSessionId}`);
  }

  /**
   * Student subscribe — nhận events chỉ dành riêng cho mình.
   * (RETAKE_GRANTED, proctoring handle, ...)
   */
  subscribeStudent(examSessionId: string, studentId: string): Observable<ExamSessionEvent> {
    const key = this.studentKey(examSessionId, studentId);
    return this.buildSubscription(this.studentChannels, key, `student:${key}`);
  }

  // ─────────────────────────────────────────────
  // Emit
  // ─────────────────────────────────────────────

  /**
   * Emit event broadcast đến toàn bộ teacher đang theo dõi ca thi.
   */
  emitEvent(event: ExamSessionEvent): void {
    const state = this.sessions.get(event.examSessionId);
    if (!state) return;

    state.subject.next({ ...event, timestamp: new Date() });
  }

  /**
   * Emit event đến đúng student channel (isolated, không leak sang student khác).
   */
  emitToStudent(examSessionId: string, studentId: string, event: ExamSessionEvent): void {
    const key = this.studentKey(examSessionId, studentId);
    const state = this.studentChannels.get(key);
    if (!state) return;

    state.subject.next({ ...event, timestamp: new Date() });
  }

  /**
   * Emit event không chứa dữ liệu riêng của ai (đổi trạng thái ca, nhắc giờ) đến mọi student đang nghe ca thi.
   */
  private emitToAllStudents(examSessionId: string, event: ExamSessionEvent): void {
    const prefix = `${examSessionId}:`;
    for (const [key, state] of this.studentChannels) {
      if (key.startsWith(prefix)) state.subject.next({ ...event, timestamp: new Date() });
    }
  }

  /**
   * Event theo danh sách thí sinh: mỗi student chỉ nhận phần của chính mình (không lộ studentId/thời gian của người khác).
   */
  private emitAttemptsToEachStudent<T extends { studentId: string }>(
    examSessionId: string,
    type: ExamSessionEvent['type'],
    payload: { updatedAttempts: T[] }
  ): void {
    for (const attempt of payload.updatedAttempts) {
      this.emitToStudent(examSessionId, attempt.studentId, {
        examSessionId,
        type,
        data: { ...payload, updatedAttempts: [attempt] },
        timestamp: new Date()
      });
    }
  }

  // ─────────────────────────────────────────────
  // Close / Cleanup
  // ─────────────────────────────────────────────

  /**
   * Đóng teacher channel của ca thi (khi ca thi kết thúc).
   */
  closeSession(examSessionId: string): void {
    const state = this.sessions.get(examSessionId);
    if (!state) return;

    state.subject.complete();
    this.sessions.delete(examSessionId);
    console.log(`[SSE] Session closed & cleaned up: ${examSessionId}`);
  }

  /**
   * Đóng student channel khi student nộp bài / bị thu bài.
   */
  closeStudentChannel(examSessionId: string, studentId: string): void {
    const key = this.studentKey(examSessionId, studentId);
    const state = this.studentChannels.get(key);
    if (!state) return;

    state.subject.complete();
    this.studentChannels.delete(key);
    console.log(`[SSE] Student channel closed: ${key}`);
  }

  /**
   * Đóng tất cả student channels của 1 ca thi (dùng kèm closeSession).
   */
  closeAllStudentChannels(examSessionId: string): void {
    for (const [key, state] of this.studentChannels.entries()) {
      if (key.startsWith(`${examSessionId}:`)) {
        state.subject.complete();
        this.studentChannels.delete(key);
        console.log(`[SSE] Student channel closed: ${key}`);
      }
    }
  }

  // ─────────────────────────────────────────────
  // Stats / Debug
  // ─────────────────────────────────────────────

  getStats(): { activeSessions: number; totalSubscribers: number; activeStudentChannels: number } {
    let totalSubscribers = 0;
    this.sessions.forEach((state) => (totalSubscribers += state.subscriberCount));
    this.studentChannels.forEach((state) => (totalSubscribers += state.subscriberCount));

    return {
      activeSessions: this.sessions.size,
      activeStudentChannels: this.studentChannels.size,
      totalSubscribers
    };
  }

  // ─────────────────────────────────────────────
  // Notify helpers — Teacher channel (broadcast)
  // ─────────────────────────────────────────────

  notifyStudentJoined(examSessionId: string, studentData: { studentId: string; studentName: string }): void {
    this.emitEvent({ examSessionId, type: 'STUDENT_JOINED', data: studentData, timestamp: new Date() });
  }

  notifyStudentSubmitted(
    examSessionId: string,
    studentData: { studentId: string; submitTime: Date; status: ExamAttemptStatus }
  ): void {
    this.emitEvent({ examSessionId, type: 'STUDENT_SUBMITTED', data: studentData, timestamp: new Date() });
  }

  notifyTeacherCollected(
    examSessionId: string,
    studentData: {
      studentId: string;
      submitTime: Date;
      status: ExamAttemptStatus;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      score: any;
    }
  ): void {
    const event: ExamSessionEvent = {
      examSessionId,
      type: 'TEACHER_COLLECTED',
      data: studentData,
      timestamp: new Date()
    };
    this.emitEvent(event);
    this.emitToStudent(examSessionId, studentData.studentId, event);
  }

  notifyViolation(
    examSessionId: string,
    violationData: {
      studentId: string;
      studentName?: string;
      studentCode: string;
      violationType: string;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      details?: any;
    }
  ): void {
    const event: ExamSessionEvent = {
      examSessionId,
      type: 'STUDENT_VIOLATION',
      data: violationData,
      timestamp: new Date()
    };
    this.emitEvent(event);
    // Thí sinh cũng nhận vi phạm của chính mình (vd: FACE_MISMATCH do worker phát hiện, FE không tự biết)
    this.emitToStudent(examSessionId, violationData.studentId, event);
  }

  notifySessionStatusChanged(examSessionId: string, status: ExamSessionStatus): void {
    const event: ExamSessionEvent = {
      examSessionId,
      type: 'SESSION_STATUS_CHANGED',
      data: { status },
      timestamp: new Date()
    };
    this.emitEvent(event);
    this.emitToAllStudents(examSessionId, event);
  }

  notifyTimeWarning(examSessionId: string, remainingMinutes: number): void {
    const event: ExamSessionEvent = {
      examSessionId,
      type: 'TIME_WARNING',
      data: { remainingMinutes },
      timestamp: new Date()
    };
    this.emitEvent(event);
    this.emitToAllStudents(examSessionId, event);
  }

  notifyAttemptPaused(
    examSessionId: string,
    payload: { status: string; updatedAttempts: { studentId: string; consumedTime: number }[] }
  ): void {
    this.emitEvent({ examSessionId, type: 'ATTEMPT_PAUSED', data: payload, timestamp: new Date() });
    this.emitAttemptsToEachStudent(examSessionId, 'ATTEMPT_PAUSED', payload);
  }

  notifyAttemptResumed(
    examSessionId: string,
    payload: { status: string; updatedAttempts: { studentId: string; consumedTime: number; lastResumedAt: Date }[] }
  ): void {
    this.emitEvent({ examSessionId, type: 'ATTEMPT_RESUMED', data: payload, timestamp: new Date() });
    this.emitAttemptsToEachStudent(examSessionId, 'ATTEMPT_RESUMED', payload);
  }

  notifyAttemptDisconnected(
    examSessionId: string,
    payload: { studentId: string; disconnectedAt: Date; previousStatus: string }
  ): void {
    this.emitEvent({ examSessionId, type: 'ATTEMPT_DISCONNECTED', data: payload, timestamp: new Date() });
  }

  // ─────────────────────────────────────────────
  // Notify helpers — Student channel (isolated)
  // ─────────────────────────────────────────────

  /**
   * Gửi proctoring handle event (FORCE_SUBMIT, LOCK, ...) đến đúng student.
   * Chỉ student đó nhận, không broadcast sang student khác.
   */
  notifySessionHandlingEvent(
    examSessionId: string,
    studentId: string,
    type: ProctoringHandleType,
    reason?: string
  ): void {
    this.emitToStudent(examSessionId, studentId, {
      examSessionId,
      type,
      // FE lọc sự kiện theo data.studentId — để null thì thí sinh bỏ qua sự kiện
      data: { studentId, reason },
      timestamp: new Date()
    });
  }

  /**
   * Gửi retake permission đến đúng student.
   */
  notifyRetakePermissionGranted(
    examSessionId: string,
    payload: {
      studentId: string;
      studentCode: string;
      examAttemptId: string;
      examId: string;
      status: string;
    }
  ): void {
    this.emitToStudent(examSessionId, payload.studentId, {
      examSessionId,
      type: 'RETAKE_GRANTED',
      data: payload,
      timestamp: new Date()
    });
  }
}
