import { err, fromPromise, ok, type Result } from './result.js';

describe('Result (ROP)', () => {
  const double = (n: number): Result<number, string> => ok(n * 2);
  const failIfOver =
    (limit: number) =>
    (n: number): Result<number, string> =>
      n > limit ? err(`over ${limit}`) : ok(n);

  it('keeps the success track through map and andThen', () => {
    const result = ok<number, string>(2)
      .andThen(double)
      .map((n) => n + 1);
    expect(result.isOk()).toBe(true);
    expect(result.unwrapOr(0)).toBe(5);
  });

  it('switches to the failure track and short-circuits the rest', () => {
    const next = jest.fn((n: number) => ok<number, string>(n));
    const result = ok<number, string>(10)
      .andThen(failIfOver(5))
      .andThen(next)
      .map((n) => n + 1);
    expect(result.isErr()).toBe(true);
    expect(next).not.toHaveBeenCalled();
    expect(result.match({ ok: () => 'ok', err: (e) => e })).toBe('over 5');
    expect(result.unwrapOr(-1)).toBe(-1);
  });

  it('maps errors only on the failure track', () => {
    expect(
      err<string, number>('boom')
        .mapErr((e) => e.toUpperCase())
        .match({ ok: String, err: (e) => e }),
    ).toBe('BOOM');
    expect(
      ok<number, string>(1)
        .mapErr(() => 'never')
        .unwrapOr(0),
    ).toBe(1);
  });

  it('runs tap side effects only on success', () => {
    const spy = jest.fn();
    ok(1).tap(spy);
    err('x').tap(spy);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(1);
  });

  it('chains async steps with andThenAsync', async () => {
    const asyncDouble = async (n: number) => ok<number, string>(n * 2);
    expect(
      (await ok<number, string>(3).andThenAsync(asyncDouble)).unwrapOr(0),
    ).toBe(6);
    const failed = await err<string, number>('nope').andThenAsync(asyncDouble);
    expect(failed.isErr()).toBe(true);
    expect(failed.isOk()).toBe(false);
  });

  it('wraps promises with fromPromise', async () => {
    expect((await fromPromise(Promise.resolve(7), () => 'e')).unwrapOr(0)).toBe(
      7,
    );
    const rejected = await fromPromise(
      Promise.reject(new Error('db down')),
      (cause) => (cause as Error).message,
    );
    expect(rejected.match({ ok: () => '', err: (e) => e })).toBe('db down');
  });
});
