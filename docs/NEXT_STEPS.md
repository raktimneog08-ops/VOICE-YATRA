# Next steps

## Demo-day checklist

1. Open the deployed HTTPS URL and run `/preflight`; verify the build stamp, API, offline audio cache and microphone permission.
2. Run `scripts/smoke-render.ps1 -BaseUrl 'https://your-service.onrender.com'` about 10 minutes before the demo; it pings health/version, prints the first health response time and opens `/preflight`. The configured paid Render service does not spin down. Its deployment/restart startup time will be recorded after the owner deploys.
3. Check phone battery, Chrome audio output volume and microphone input level.
4. Keep the approved backup recording ready in case the venue is too noisy.
5. Check offline demo mode with the venue network unavailable, including reset and the typed/tap fallback.

## Release freeze

No new features are planned for this demo. Only P0 fixes are in scope. The project owner will deploy using [docs/DEPLOYMENT.md](DEPLOYMENT.md) and run the real-phone checklist in `DEMO.md`.

Voice pace, pitch, loudness, temperature and speaker remain unchanged until the user supplies the requested diagnostic log and speaker choice. The live Gemini test can be run after the configured project's quota is restored.
