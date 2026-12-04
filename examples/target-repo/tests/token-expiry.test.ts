import { describe, expect, it } from 'vitest';
import { createTokenStore } from '../src/token-store';

const MINUTE = 60_000;

describe('token expiry', () => {
  it('accepts a token within 30 minutes', () => {
    let now = 1_000_000;
    const tokens = createTokenStore({ now: () => now });
    const token = tokens.issue('ada@example.com');

    now += 29 * MINUTE;
    expect(tokens.consume(token)).toBe('ada@example.com');
  });

  it('rejects a token after 30 minutes', () => {
    let now = 1_000_000;
    const tokens = createTokenStore({ now: () => now });
    const token = tokens.issue('ada@example.com');

    now += 31 * MINUTE;
    expect(tokens.consume(token)).toBeNull();
  });

  it('honours a custom lifetime', () => {
    let now = 0;
    const tokens = createTokenStore({ ttlMs: 1000, now: () => now });
    const token = tokens.issue('ada@example.com');

    now = 1001;
    expect(tokens.consume(token)).toBeNull();
  });
});
