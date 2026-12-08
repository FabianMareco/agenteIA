/** Reintentos de publicación: 3 intentos en total, esperando 15 y 30 minutos. */
export const MAX_PUBLISH_ATTEMPTS = 3;

export function retryDelayMinutes(attemptsSoFar: number): number {
  return 15 * 2 ** Math.max(0, attemptsSoFar - 1);
}

/** Qué hacer después de un error: reintentar más tarde o rendirse y avisar. */
export function nextStepAfterError(attemptsSoFar: number, retryable: boolean, now: Date) {
  if (retryable && attemptsSoFar < MAX_PUBLISH_ATTEMPTS) {
    return { giveUp: false as const, nextAttemptAt: new Date(now.getTime() + retryDelayMinutes(attemptsSoFar) * 60_000) };
  }
  return { giveUp: true as const, nextAttemptAt: null };
}
