---
id: T-4
type: task
title: Enforce the password policy
status: todo
implements: [R-2]
criteria: [AC-5]
depends_on: [T-3]
constraints: [C-2]
---

Extend `ResetResult` in `src/reset-password.ts` with `{ ok: false; reason: 'password_too_short' }`. Passwords shorter than 12 characters are rejected before the token is consumed. Add a test for it in `tests/password-policy.test.ts`.
