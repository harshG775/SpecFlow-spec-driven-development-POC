import { describe, expect, it } from 'vitest';
import { resetPassword } from '../src/reset-password';
import { createTokenStore } from '../src/token-store';
import { createUserStore } from '../src/users';

describe('resetPassword', () => {
  it('replaces the old password with the new one', () => {
    const users = createUserStore(['ada@example.com']);
    const tokens = createTokenStore();
    users.setPassword('ada@example.com', 'the-old-password');

    const result = resetPassword({ users, tokens }, tokens.issue('ada@example.com'), 'a-much-longer-new-password');

    expect(result).toEqual({ ok: true });
    expect(users.verify('ada@example.com', 'a-much-longer-new-password')).toBe(true);
    expect(users.verify('ada@example.com', 'the-old-password')).toBe(false);
  });

  it('rejects a token that was never issued', () => {
    const users = createUserStore(['ada@example.com']);
    const result = resetPassword({ users, tokens: createTokenStore() }, 'f'.repeat(64), 'a-much-longer-new-password');
    expect(result).toEqual({ ok: false, reason: 'invalid_token' });
  });
});
