/**
 * Per-user, per-scope serialization (single Node process). Purchase entry points run inside
 * withUserLock(userId, 'purchase', fn) so two concurrent buys from one user never interleave
 * their debit → provider → refund sequences. Wallet debits are atomic on their own; this lock
 * additionally keeps provider calls and refunds strictly ordered per user.
 */
const tails = new Map<string, Promise<unknown>>();

export async function withUserLock<T>(userId: number, scope: string, fn: () => Promise<T>): Promise<T> {
  const key = `${scope}:${userId}`;
  const prev = tails.get(key) ?? Promise.resolve();
  let release!: () => void;
  const mine = new Promise<void>((r) => (release = r));
  const tail = prev.then(() => mine);
  tails.set(key, tail);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (tails.get(key) === tail) tails.delete(key);
  }
}
