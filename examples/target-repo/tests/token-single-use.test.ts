import { describe, expect, it } from 'vitest';
import { createTokenStore } from '../src/token-store';

describe('token store', () => {
  it('lets a token be consumed once', () => {
    const tokens = createTokenStore();
    const token = tokens.issue('ada@example.com');

    expect(tokens.consume(token)).toBe('ada@example.com');
    expect(tokens.consume(token)).toBeNull();
  });

  it('rejects tokens it never issued', () => {
    expect(createTokenStore().consume('not-a-token')).toBeNull();
  });

  it('issues a different token every time', () => {
    const tokens = createTokenStore();
    expect(tokens.issue('ada@example.com')).not.toBe(tokens.issue('ada@example.com'));
  });
});
