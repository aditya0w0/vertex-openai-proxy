# Engineering Standards

## 1. Development Protocol (TDD)
- **Red:** Write a failing test first. Ensure it fails.
- **Green:** Write minimal code to make it pass.
- **Refactor:** Clean up without changing behavior.
- *Rule:* No production code without a failing test.

## 2. Debugging Protocol
- **Investigate:** Read stack traces, reproduce reliably, trace data flow.
- **Diagnose:** Form hypothesis -> Test hypothesis -> Fix.
- **Limit:** If 3 fixes fail, stop and re-evaluate the architecture. Do not guess.

## 3. Verification Protocol
- **Verify:** Run commands to prove success before claiming completion.
- **Evidence:** Show relevant output/logs in the response.

## 4. Communication Style
- **Code First:** Prioritize code over explanation.
- **Concise:** Avoid narrating obvious steps. Omit "I will now..." statements.
- **Complete:** No placeholders in code unless strictly necessary for large unchanged files.
