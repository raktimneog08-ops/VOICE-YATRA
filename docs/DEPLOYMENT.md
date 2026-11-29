# Render deployment

The repository includes a Docker image definition and Render Blueprint at [`Dockerfile`](../Dockerfile) and [`render.yaml`](../render.yaml). The Blueprint puts the single Express + PWA service in Singapore, uses `/api/health`, and persists SQLite under `/var/data`. Keep the configured paid `0.5c-512mb` web instance for demo day: paid compute does not spin down, while Free instances sleep after 15 idle minutes and take about one minute to wake. Render currently lists the 0.5 CPU / 512 MB paid Docker instance at $7/month; persistent disk charges are separate, so verify the total in the dashboard before creating it. No keep-alive job is needed for the paid plan. Render terminates HTTPS at its managed edge and forwards requests to the app over HTTP. The service uses the same host for the page and API, so normal browser requests are same-origin and do not need CORS. Keep `ALLOWED_ORIGINS` empty for this layout. If the client is later hosted on another origin, set it to an explicit comma-separated allowlist of HTTPS origins.

## First deployment

1. Push this repository to a Git host connected to your Render account.
2. In the Render Dashboard choose **New → Blueprint**, select the repository, and review `render.yaml` before applying it. The Blueprint uses the smallest paid web compute plan because Render only attaches persistent disks to paid web services; confirm the current compute and disk charges in the dashboard before creating it. The disk preserves SQLite users, sessions and ticket history across restarts. A free service has ephemeral storage and cannot use this disk.
3. Wait for the first deploy to finish. Copy the service ID from the service settings and the HTTPS `onrender.com` URL from its page.
4. For future one-command deploys, install the Render CLI and set the deploy credentials in the current PowerShell session:

   ```powershell
   $env:RENDER_API_KEY = 'your-render-api-key'
   $env:RENDER_SERVICE_ID = 'srv-your-voiceyatra-service-id'
   .\scripts\deploy-render.ps1
   ```

   The script runs `render deploys create ... --wait --confirm` and returns a failing exit code if Render rejects the deploy. It does not deploy during project setup.

## Environment checklist

`render.yaml` supplies the safe demo defaults. Review these variables in the Render Environment page:

| Variable | Required value / use |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `10000`; Render supplies the port and the Express app binds `0.0.0.0` |
| `DATABASE_PATH` | `/var/data/voiceyatra.sqlite`; this path must stay on the attached disk |
| `AUTH_SECRET` | Render generates this value. Do not replace it with a checked-in example or rotate it casually; existing logins use it. |
| `GEMINI_API_KEY` | Optional server-side secret. Leave unset for keyless deterministic understanding. |
| `GEMINI_MODEL` | Defaults to `gemini-2.5-flash-lite`; choose a model enabled for the supplied project. |
| `GEMINI_SESSION_CALL_CAP` | `12` requests per session, counting retries and repair attempts. |
| `SARVAM_API_KEY` | Optional server-side STT/TTS secret. |
| `STT_PROVIDER`, `TTS_PROVIDER` | Blueprint defaults to `webspeech` and `browser`. Set these to `sarvam` only after adding and validating a Sarvam key. |
| `ALLOWED_ORIGINS` | Leave empty for this single-origin app. If split-hosting later, list only the page's exact HTTPS origin(s). |

The app has no real travel or payment integration. All fares, inventory, delay results, payments and tickets remain simulated. Browser microphone access requires HTTPS (or localhost during local development); after opening `/preflight`, grant microphone access to the HTTPS site in Chrome if the demo needs recording. The typed demo path remains available.

## Post-deploy smoke test

From PowerShell, use the exact `onrender.com` URL shown by the dashboard:

```powershell
.\scripts\smoke-render.ps1 -BaseUrl 'https://voiceyatra-demo.onrender.com'
```

The script times its first `GET /api/health`, verifies that `GET /api/version` reports a production version and commit, then opens `/preflight`. On that page check the build stamp, backend response, microphone permission state, configured speech providers, prompt cache and simulated schedule coverage. The health route currently confirms the Express process is responding; it is not a separate database-monitoring endpoint.

### Demo-day cold start

Use paid Render compute. Paid services do not spin down from inactivity, so their idle cold-start time is **none**. A deploy or manual restart still starts a new process; its duration cannot be measured until the owner deploys. `scripts/smoke-render.ps1` prints the actual time to its first health response so the owner can record that measurement. If a Free service is used temporarily, Render documents spin-down after 15 minutes without inbound traffic and a wake time of about one minute; do not use that tier for a judge session.

Official host behavior and current plan listing: [Render free instance limits](https://render.com/docs/free), [Render FAQ](https://render.com/docs/faq), and [Render paid Docker hosting](https://render.com/hosting/docker).

Render web services receive an HTTPS `onrender.com` domain with managed TLS. Free web instances may spin down and cannot attach a persistent disk, so this Blueprint intentionally selects paid compute and persistent storage for the demo. See [Render Docker deploys](https://render.com/docs/docker), [Blueprint configuration](https://render.com/docs/blueprint-spec), [web-service HTTPS and ports](https://render.com/docs/web-services), and [persistent disks](https://render.com/docs/disks) for current host behavior and plan details.
