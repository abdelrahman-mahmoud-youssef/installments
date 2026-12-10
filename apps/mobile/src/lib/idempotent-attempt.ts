import { randomUUID } from 'expo-crypto';

export interface IdempotentAttempt {
  key: string;
  payload: string;
}

export function resolveIdempotentAttempt(
  previousAttempt: IdempotentAttempt | null,
  payload: unknown,
): IdempotentAttempt {
  const serializedPayload = JSON.stringify(payload);
  if (previousAttempt?.payload === serializedPayload) {
    return previousAttempt;
  }
  return { key: randomUUID(), payload: serializedPayload };
}
