---
id: T-3
type: task
title: Reset the password with a token
status: todo
implements: [R-2]
criteria: [AC-3]
depends_on: [T-1]
constraints: [C-2]
---

Create `src/reset-password.ts`:

```ts
export interface ResetPasswordDeps {
  users: UserStore;
  tokens: TokenStore;
}

export type ResetResult = { ok: true } | { ok: false; reason: 'invalid_token' };

export function resetPassword(deps: ResetPasswordDeps, token: string, newPassword: string): ResetResult;
```

Consume the token and call `users.setPassword` for the address it belongs to.
