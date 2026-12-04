---
id: TS-1
type: test
title: A known email gets a token
status: ready
verifies: [AC-1]
command: pnpm exec vitest run tests/request-reset.test.ts
---

Runs `tests/request-reset.test.ts` in the target repository.
