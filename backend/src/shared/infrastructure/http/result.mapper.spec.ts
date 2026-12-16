import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppErrors } from '../../domain/app-error.js';
import { err, ok } from '../../domain/result.js';
import { toHttpException, unwrapOrThrow } from './result.mapper.js';

describe('result.mapper', () => {
  it.each([
    [AppErrors.notFound('x'), NotFoundException],
    [AppErrors.validation('x'), BadRequestException],
    [AppErrors.conflict('x'), ConflictException],
    [AppErrors.paymentGateway('x'), BadGatewayException],
    [
      AppErrors.unexpected('x', new Error('secret')),
      InternalServerErrorException,
    ],
  ])('maps %o to the right HTTP exception', (error, expected) => {
    expect(toHttpException(error)).toBeInstanceOf(expected);
  });

  it('hides internal details on unexpected errors', () => {
    const exception = toHttpException(
      AppErrors.unexpected('db password wrong'),
    );
    expect(exception.message).toBe('Unexpected error');
  });

  it('unwraps success values', () => {
    expect(unwrapOrThrow(ok(42))).toBe(42);
  });

  it('throws the mapped exception on failure', () => {
    expect(() => unwrapOrThrow(err(AppErrors.notFound('missing')))).toThrow(
      NotFoundException,
    );
  });
});
