# Live Gemini replay status

The live Gemini readiness check returned HTTP 429 (quota/rate limit). It retried once, opened the 60-second circuit and kept the interpreter on the deterministic local path:

```text
GEMINI_QUOTA_CIRCUIT_OPEN status 429 retryCount 1
LIVE_GEMINI_RESULT {"interpreter":"local","model":"gemini-2.5-flash-lite","latencyMs":1510,"schemaValidated":false,"quotaLimit":true,"fallbackReason":"Gemini HTTP 429"}
LIVE_GEMINI_FAIL: provider did not return a schema-validated response
```

Because the configured project is still quota-limited, the five production conversation replays were run with Gemini disabled and the local parser active. No live Gemini pass is claimed. When quota recovers, rerun `npm run test:gemini:live`; the production conversation harness remains available at `tests/production-proof.mjs`.
