import { GeminiService } from 'modules/gemini/gemini.service';

// Dữ liệu mô phỏng đúng đầu ra thật của Gemini (xem kết quả chạy thử prompt) rồi cho qua hậu xử lý của service.
describe('GeminiService.postProcessPayload – giữ số câu in trong đề', () => {
  const svc = new GeminiService({ get: () => 'test-key' } as any);
  const run = (payload: unknown) => (svc as any).postProcessPayload(payload);
  const q = (n: number, text: string) => ({
    questionNumber: n,
    questionText: text,
    questionType: 'single_choice',
    options: []
  });

  it('đoạn trích bắt đầu ở câu 21, câu chỉ-có-đáp-án ("Question 21" không có dấu :) vẫn là 21', () => {
    const out = run({
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          questions: [
            q(21, 'Question 21'),
            q(22, 'He asked me ______ I was going.'),
            q(23, 'How many islands?'),
            q(24, 'Question 24')
          ],
          questionGroups: [{ groupInstruction: 'Read the passage...', questionIndices: [23, 24] }]
        }
      ]
    });
    expect(out.parts[0].questions.map((x: any) => x.questionNumber)).toEqual([21, 22, 23, 24]);
  });

  it('câu không có số trong text vẫn dùng số model trả, không bị đếm lại từ 1', () => {
    const out = run({
      hasParts: false,
      parts: [{ partIndex: 1, questions: [q(22, 'He asked me ______'), q(23, 'Why?')], questionGroups: [] }]
    });
    expect(out.parts[0].questions.map((x: any) => x.questionNumber)).toEqual([22, 23]);
  });

  it('đề nhiều phần, đánh số liên tục: số duy nhất toàn đề', () => {
    const out = run({
      hasParts: true,
      parts: [
        { partIndex: 1, questions: [q(1, 'Câu 1. A'), q(2, 'Câu 2. B')], questionGroups: [] },
        { partIndex: 2, questions: [q(3, 'Nhận định sau đúng hay sai'), q(4, 'Giải phương trình')], questionGroups: [] }
      ]
    });
    expect(out.parts.flatMap((p: any) => p.questions.map((x: any) => x.questionNumber))).toEqual([1, 2, 3, 4]);
  });
});
