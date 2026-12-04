---
id: C-1
type: constraint
title: Tokens come from the Node crypto module
status: active
applies_to: [R-1, R-2]
---

Reset tokens are 32 random bytes from `node:crypto`, written as 64 hex characters. They are never derived from the email address.
