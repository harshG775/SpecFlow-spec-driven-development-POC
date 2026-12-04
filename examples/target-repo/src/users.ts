import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export interface UserStore {
  has(email: string): boolean;
  /** Throws for an address that is not registered. */
  setPassword(email: string, password: string): void;
  verify(email: string, password: string): boolean;
}

interface PasswordRecord {
  salt: Buffer;
  hash: Buffer;
}

const KEY_LENGTH = 32;

/** An in-memory user store. Registered users start without a password. */
export function createUserStore(emails: string[]): UserStore {
  const records = new Map<string, PasswordRecord | null>(emails.map((email) => [email, null]));

  return {
    has: (email) => records.has(email),
    setPassword(email, password) {
      if (!records.has(email)) throw new Error(`Unknown user: ${email}`);
      const salt = randomBytes(16);
      records.set(email, { salt, hash: scryptSync(password, salt, KEY_LENGTH) });
    },
    verify(email, password) {
      const record = records.get(email);
      if (!record) return false;
      return timingSafeEqual(record.hash, scryptSync(password, record.salt, KEY_LENGTH));
    },
  };
}
