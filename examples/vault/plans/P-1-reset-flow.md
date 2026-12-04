---
id: P-1
type: plan
title: Password reset flow
status: active
covers: [R-1, R-2]
---

1. A token store issues and consumes tokens (T-1).
2. The request handler asks the store for a token and hands it to the mail sender (T-2).
3. The reset handler consumes a token and sets the password (T-3).
4. The password policy is enforced on top of the reset handler (T-4).
