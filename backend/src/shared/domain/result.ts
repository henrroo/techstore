/**
 * Railway Oriented Programming primitive.
 *
 * A use case is a pipeline of steps; each step returns a `Result`.
 * The happy path stays on the "success track" while any failure switches
 * to the "failure track" and short-circuits the remaining steps.
 */
export type Result<T, E> = Ok<T, E> | Err<T, E>;

interface ResultMethods<T, E> {
  isOk(): this is Ok<T, E>;
  isErr(): this is Err<T, E>;
  map<U>(fn: (value: T) => U): Result<U, E>;
  mapErr<F>(fn: (error: E) => F): Result<T, F>;
  andThen<U, F = E>(fn: (value: T) => Result<U, F>): Result<U, E | F>;
  andThenAsync<U, F = E>(
    fn: (value: T) => Promise<Result<U, F>>,
  ): Promise<Result<U, E | F>>;
  tap(fn: (value: T) => void): Result<T, E>;
  match<R>(handlers: { ok: (value: T) => R; err: (error: E) => R }): R;
  unwrapOr(fallback: T): T;
}

export class Ok<T, E = never> implements ResultMethods<T, E> {
  readonly ok = true as const;
  constructor(readonly value: T) {}

  isOk(): this is Ok<T, E> {
    return true;
  }
  isErr(): this is Err<T, E> {
    return false;
  }
  map<U>(fn: (value: T) => U): Result<U, E> {
    return new Ok(fn(this.value));
  }
  mapErr<F>(): Result<T, F> {
    return new Ok(this.value);
  }
  andThen<U, F = E>(fn: (value: T) => Result<U, F>): Result<U, E | F> {
    return fn(this.value);
  }
  andThenAsync<U, F = E>(
    fn: (value: T) => Promise<Result<U, F>>,
  ): Promise<Result<U, E | F>> {
    return fn(this.value);
  }
  tap(fn: (value: T) => void): Result<T, E> {
    fn(this.value);
    return this;
  }
  match<R>(handlers: { ok: (value: T) => R; err: (error: E) => R }): R {
    return handlers.ok(this.value);
  }
  unwrapOr(): T {
    return this.value;
  }
}

export class Err<T, E> implements ResultMethods<T, E> {
  readonly ok = false as const;
  constructor(readonly error: E) {}

  isOk(): this is Ok<T, E> {
    return false;
  }
  isErr(): this is Err<T, E> {
    return true;
  }
  map<U>(): Result<U, E> {
    return new Err(this.error);
  }
  mapErr<F>(fn: (error: E) => F): Result<T, F> {
    return new Err(fn(this.error));
  }
  andThen<U, F = E>(): Result<U, E | F> {
    return new Err(this.error);
  }
  andThenAsync<U, F = E>(): Promise<Result<U, E | F>> {
    return Promise.resolve(new Err(this.error));
  }
  tap(): Result<T, E> {
    return this;
  }
  match<R>(handlers: { ok: (value: T) => R; err: (error: E) => R }): R {
    return handlers.err(this.error);
  }
  unwrapOr(fallback: T): T {
    return fallback;
  }
}

export const ok = <T, E = never>(value: T): Result<T, E> => new Ok(value);
export const err = <E, T = never>(error: E): Result<T, E> => new Err(error);

/** Wraps a promise that may reject into a `Result`, mapping the rejection. */
export async function fromPromise<T, E>(
  promise: Promise<T>,
  onError: (cause: unknown) => E,
): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
}
