---
id: TS-4
type: test
title: A token works once
status: ready
verifies: [AC-4]
command: pnpm exec vitest run tests/token-single-use.test.ts
---

Runs `tests/token-single-use.test.ts` in the target repository.
