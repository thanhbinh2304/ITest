import { ExamSessionSseService } from 'modules/exam-session/services/exam-session-sse.service';

describe('ExamSessionSseService – định tuyến sự kiện tới sinh viên', () => {
  const S = 'session-1';
  let svc: ExamSessionSseService;
  let got: Record<string, any[]>;

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    svc = new ExamSessionSseService();
    got = { teacher: [], A: [], B: [], other: [] };
    svc.subscribeToSession(S).subscribe((e) => got.teacher.push(e));
    svc.subscribeStudent(S, 'A').subscribe((e) => got.A.push(e));
    svc.subscribeStudent(S, 'B').subscribe((e) => got.B.push(e));
    svc.subscribeStudent('session-2', 'A').subscribe((e) => got.other.push(e));
  });

  it('đổi trạng thái ca / nhắc giờ: giám thị và mọi sinh viên của ca đó, không sang ca khác', () => {
    svc.notifySessionStatusChanged(S, 'PAUSE' as any);
    svc.notifyTimeWarning(S, 5);
    expect([got.teacher, got.A, got.B].map((l) => l.map((e) => e.type))).toEqual([
      ['SESSION_STATUS_CHANGED', 'TIME_WARNING'],
      ['SESSION_STATUS_CHANGED', 'TIME_WARNING'],
      ['SESSION_STATUS_CHANGED', 'TIME_WARNING']
    ]);
    expect(got.other).toHaveLength(0);
  });

  it('tạm dừng hàng loạt: mỗi sinh viên chỉ thấy phần của mình', () => {
    svc.notifyAttemptPaused(S, {
      status: 'PAUSE',
      updatedAttempts: [
        { studentId: 'A', consumedTime: 10 },
        { studentId: 'B', consumedTime: 20 }
      ]
    });
    expect(got.teacher[0].data.updatedAttempts).toHaveLength(2);
    expect(got.A[0].data.updatedAttempts).toEqual([{ studentId: 'A', consumedTime: 10 }]);
    expect(got.B[0].data.updatedAttempts).toEqual([{ studentId: 'B', consumedTime: 20 }]);
  });

  it('thu bài: chỉ sinh viên bị thu nhận được', () => {
    svc.notifyTeacherCollected(S, { studentId: 'A', submitTime: new Date(), status: 'COMPLETED' as any, score: 8 });
    expect(got.A.map((e) => e.type)).toEqual(['TEACHER_COLLECTED']);
    expect(got.B).toHaveLength(0);
  });

  it('dọn kênh khỏi bộ nhớ khi hết người nghe', () => {
    const fresh = new ExamSessionSseService();
    const sub = fresh.subscribeStudent(S, 'X').subscribe();
    const sub2 = fresh.subscribeToSession(S).subscribe();
    expect(fresh.getStats()).toMatchObject({ activeStudentChannels: 1, activeSessions: 1 });
    sub.unsubscribe();
    sub2.unsubscribe();
    expect(fresh.getStats()).toMatchObject({ activeStudentChannels: 0, activeSessions: 0 });
  });
});
