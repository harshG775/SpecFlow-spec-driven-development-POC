---
id: TS-5
type: test
title: A token expires after 30 minutes
status: ready
verifies: [AC-4]
command: pnpm exec vitest run tests/token-expiry.test.ts
---

Runs `tests/token-expiry.test.ts` in the target repository.
