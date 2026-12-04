---
id: TS-3
type: test
title: The new password replaces the old one
status: ready
verifies: [AC-3]
command: pnpm exec vitest run tests/reset-password.test.ts
---

Runs `tests/reset-password.test.ts` in the target repository.
