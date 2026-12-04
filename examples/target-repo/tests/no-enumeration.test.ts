import { describe, expect, it } from 'vitest';
import { requestReset } from '../src/request-reset';
import { createTokenStore } from '../src/token-store';
import { createUserStore } from '../src/users';

describe('requestReset for an unknown address', () => {
  it('sends nothing and answers exactly as it does for a registered address', () => {
    const sent: string[] = [];
    const deps = {
      users: createUserStore(['ada@example.com']),
      tokens: createTokenStore(),
      send: (email: string) => sent.push(email),
    };

    const known = requestReset(deps, 'ada@example.com');
    sent.length = 0;
    const unknown = requestReset(deps, 'nobody@example.com');

    expect(unknown).toEqual(known);
    expect(sent).toEqual([]);
  });
});
