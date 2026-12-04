---
id: T-2
type: task
title: Handle reset requests
status: todo
implements: [R-1]
criteria: [AC-1, AC-2]
depends_on: [T-1]
constraints: [C-1, C-2]
---

Create `src/request-reset.ts`. `UserStore` is in `src/users.ts` and `TokenStore` is in `src/token-store.ts`.

```ts
export interface RequestResetDeps {
  users: UserStore;
  tokens: TokenStore;
  /** Delivers the token to the address, for example by email. */
  send: (email: string, token: string) => void;
}

export function requestReset(deps: RequestResetDeps, email: string): { message: string };
```

A registered address gets one token through `send`. An unknown address gets nothing. Both calls return the same `message`.
