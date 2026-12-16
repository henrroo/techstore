import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AppError } from '../../domain/app-error.js';
import type { Result } from '../../domain/result.js';

const logger = new Logger('ResultMapper');

/** Translates a domain error into the matching HTTP exception. */
export function toHttpException(error: AppError): HttpException {
  switch (error.type) {
    case 'NOT_FOUND':
      return new NotFoundException(error.message);
    case 'VALIDATION':
      return new BadRequestException(error.message);
    case 'CONFLICT':
      return new ConflictException(error.message);
    case 'PAYMENT_GATEWAY':
      logger.warn(`${error.message}`);
      return new BadGatewayException(error.message);
    default:
      logger.error(
        error.message,
        error.cause instanceof Error ? error.cause.stack : undefined,
      );
      // Never leak internal details to the client.
      return new InternalServerErrorException('Unexpected error');
  }
}

/** Ends the railway at the HTTP edge: returns the value or throws. */
export function unwrapOrThrow<T>(result: Result<T, AppError>): T {
  return result.match({
    ok: (value) => value,
    err: (error) => {
      throw toHttpException(error);
    },
  });
}
