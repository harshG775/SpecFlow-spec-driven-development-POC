---
id: T-1
type: task
title: Build the token store
status: todo
implements: [R-2]
criteria: [AC-4]
depends_on: []
constraints: [C-1]
---

Create `src/token-store.ts` with these exports:

```ts
export interface TokenStore {
  /** Returns a new token for the email address. */
  issue(email: string): string;
  /** Returns the email address the token was issued for, or null. The token cannot be used again. */
  consume(token: string): string | null;
}

export interface TokenStoreOptions {
  /** How long a token stays valid. Defaults to 30 minutes. */
  ttlMs?: number;
  /** The clock, in milliseconds. Defaults to Date.now. */
  now?: () => number;
}

export function createTokenStore(options?: TokenStoreOptions): TokenStore;
```

Unknown, used and expired tokens all return null.
