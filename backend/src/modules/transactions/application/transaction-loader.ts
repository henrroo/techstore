import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import type { Transaction } from '../domain/transaction.js';
import type { TransactionRepositoryPort } from '../domain/transaction.repository.port.js';

export async function loadTransaction(
  transactions: TransactionRepositoryPort,
  id: string,
): Promise<Result<Transaction, AppError>> {
  const found = await fromPromise(transactions.findById(id), (cause) =>
    AppErrors.unexpected('Could not load transaction', cause),
  );
  return found.andThen((t) =>
    t ? ok(t) : err(AppErrors.notFound(`Transaction ${id} not found`)),
  );
}
