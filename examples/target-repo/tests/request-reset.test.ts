import { describe, expect, it } from 'vitest';
import { requestReset } from '../src/request-reset';
import { createTokenStore } from '../src/token-store';
import { createUserStore } from '../src/users';

describe('requestReset for a registered address', () => {
  it('hands exactly one token for that address to the sender', () => {
    const sent: Array<{ email: string; token: string }> = [];
    const tokens = createTokenStore();
    const users = createUserStore(['ada@example.com']);

    requestReset({ users, tokens, send: (email, token) => sent.push({ email, token }) }, 'ada@example.com');

    expect(sent).toHaveLength(1);
    expect(sent[0]?.email).toBe('ada@example.com');
    expect(sent[0]?.token).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens.consume(sent[0]?.token ?? '')).toBe('ada@example.com');
  });
});
