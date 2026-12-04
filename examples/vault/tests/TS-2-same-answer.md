---
id: TS-2
type: test
title: Known and unknown emails get the same answer
status: ready
verifies: [AC-2]
command: pnpm exec vitest run tests/no-enumeration.test.ts
---

Runs `tests/no-enumeration.test.ts` in the target repository.
