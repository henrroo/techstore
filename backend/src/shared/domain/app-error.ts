export type AppErrorType =
  'NOT_FOUND' | 'VALIDATION' | 'CONFLICT' | 'PAYMENT_GATEWAY' | 'UNEXPECTED';

/** Domain-level failure carried on the failure track of a `Result`. */
export interface AppError {
  readonly type: AppErrorType;
  readonly message: string;
  readonly cause?: unknown;
}

export const AppErrors = {
  notFound: (message: string): AppError => ({ type: 'NOT_FOUND', message }),
  validation: (message: string): AppError => ({ type: 'VALIDATION', message }),
  conflict: (message: string): AppError => ({ type: 'CONFLICT', message }),
  paymentGateway: (message: string, cause?: unknown): AppError => ({
    type: 'PAYMENT_GATEWAY',
    message,
    cause,
  }),
  unexpected: (message: string, cause?: unknown): AppError => ({
    type: 'UNEXPECTED',
    message,
    cause,
  }),
};
