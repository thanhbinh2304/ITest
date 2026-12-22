import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { FaceVerificationService } from 'modules/face-verification/services/face-verification.service';

jest.mock('common/constants', () => ({ AppConfig: { DOMAIN: { API_PY: 'http://face' } } }));

const axiosError = (status?: number, code?: string) => ({
  response: status ? { status, data: '<html>' } : undefined,
  code
});
const ok = { data: { success: true, matched: true, accuracy: 0.9, distance: 0.1, tolerance: 0.5, status: 'ok' } };
const file = { buffer: Buffer.from('img'), originalname: 'f.jpg', mimetype: 'image/jpeg' } as Express.Multer.File;

describe('FaceVerificationService', () => {
  let post: jest.Mock;
  let service: FaceVerificationService;

  beforeEach(() => {
    jest.useFakeTimers();
    post = jest.fn();
    const logger = { setContext: jest.fn(), error: jest.fn(), warn: jest.fn() };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new FaceVerificationService({ post } as any, logger as any);
  });

  afterEach(() => jest.useRealTimers());

  const run = async (p: Promise<unknown>) => {
    const settled = p.then(
      (v) => ({ v }),
      (e) => ({ e })
    );
    await jest.runAllTimersAsync();
    return settled as Promise<{ v?: unknown; e?: unknown }>;
  };

  it('retries a 502 and succeeds, rebuilding the form each attempt', async () => {
    post.mockReturnValueOnce(throwError(() => axiosError(502))).mockReturnValueOnce(of(ok));
    const { v } = await run(service.verifyFace(file, [0.1]));
    expect(v).toMatchObject({ match: true });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0][1]).not.toBe(post.mock.calls[1][1]);
    expect(post.mock.calls[0][2]).toMatchObject({ timeout: 30_000 });
  });

  it('gives up after 3 attempts and returns 503, not 400', async () => {
    post.mockReturnValue(throwError(() => axiosError(502)));
    const { e } = await run(service.verifyFace(file, [0.1]));
    expect(e).toBeInstanceOf(ServiceUnavailableException);
    expect(post).toHaveBeenCalledTimes(3);
  });

  it('does not retry a timeout, maps it to 503', async () => {
    post.mockReturnValue(throwError(() => axiosError(undefined, 'ECONNABORTED')));
    const { e } = await run(service.verifyFace(file, [0.1]));
    expect(e).toBeInstanceOf(ServiceUnavailableException);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('keeps 422 from the AI service as 400 without retry', async () => {
    post.mockReturnValue(throwError(() => ({ response: { status: 422, data: { detail: 'no face' } } })));
    const { e } = await run(service.verifyFace(file, [0.1]));
    expect(e).toBeInstanceOf(BadRequestException);
    expect((e as BadRequestException).message).toBe('no face');
    expect(post).toHaveBeenCalledTimes(1);
  });
});
