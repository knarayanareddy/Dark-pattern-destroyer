# Dark Pattern Destroyer

A local-first browser extension (Chrome/Edge MV3) plus a FastAPI helper service.
It detects common dark patterns on pages and offers counter-actions: unchecking
pre-ticked consent boxes, revealing hidden exit paths, exposing fake urgency,
neutralizing shaming text, and planning cancel journeys with a local Ollama model.

## Repository layout

- `extension/` — Manifest V3 extension: content scripts, background service
  worker, popup, options page, overlay UI, and icons.
- `backend/` — FastAPI service with SQLite report/cache storage, local Ollama
  vision analysis, YOLO-assisted detection, and a cancel-journey planner.
- `test_site.html` — local demo page with sample dark patterns.
- `tests/` — Node and Python unit tests for safety/validation helpers.

## Run the backend

Requires Python 3.10+ and a local [Ollama](https://ollama.com/) if you want AI
analysis (`ollama pull llama3.2-vision:latest`, `ollama pull qwen2.5:3b`).

```bash
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
python3 main.py
```

The API listens on `http://127.0.0.1:8000` by default. Configure with env vars:

| Variable | Default | Purpose |
|---|---|---|
| `HOST` | `127.0.0.1` | Bind address. Keep loopback unless you add auth and TLS. |
| `PORT` | `8000` | Bind port. |
| `DPD_API_TOKEN` | empty | If set, `/api/*` requires `X-API-Key: <token>` (or Bearer). |
| `DPD_ALLOWED_ORIGINS` | empty | Extra comma-separated CORS origins. |
| `DPD_ALLOWED_ORIGIN_REGEX` | extension + loopback origins | Regex for allowed CORS origins. |
| `OLLAMA_URL` | `http://localhost:11434/api/chat` | Local Ollama chat endpoint. |
| `VISION_MODEL` | `llama3.2-vision:latest` | Vision model name. |
| `PLANNER_MODEL` | `qwen2.5:3b` | Cancel-journey planner model. |

Data is stored locally in `backend/data/patterns.db` (SQLite, files chmod 600).

## Load the extension

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Open `test_site.html` (or any site). Use the popup for stats, fixes, AI scan,
   report, and cancel help. Open extension **Options** to set endpoints, the
   optional backend token, exemptions, and detection layers.

The extension requests `host_permissions: <all_urls>` because it injects
content scripts on pages. Other permissions are `activeTab`, `storage`, and
`alarms`. Network calls to the backend go through the background service worker
with the configured backend URL restricted to `http(s)` origins.

## Security and privacy notes

- **Local by default:** the backend binds loopback, uses local Ollama/HTTP, and
  stores reports in local SQLite. No analytics or third-party telemetry.
- **Optional API token:** set `DPD_API_TOKEN` on the backend and the matching
  token in extension Options to require `X-API-Key` on API calls.
- **Untrusted output is escaped:** page text and AI responses are inserted with
  escaping/DOM text APIs in overlays, reports, and options views.
- **Cancel journey steps are validated:** auto-navigation allows only `http(s)`
  URLs, waits are bounded, and invalid steps are ignored.
- **CORS is restricted** to extension origins and loopback dev origins by
  default; add explicit origins with `DPD_ALLOWED_ORIGINS` if needed.
- **Permissions:** the extension reads page content on all sites to detect
  patterns. Exempt trusted domains in Options or disable layers you do not want.

## Testing and CI

```bash
node --test tests/safety.test.js
python3 -m unittest discover -s tests -p 'test_*.py' -v
python3 -m compileall -q backend
for f in $(git ls-files 'extension/**/*.js'); do node --check "$f"; done
```

GitHub Actions (`.github/workflows/ci.yml`) runs these checks on pushes and pull
requests with SHA-pinned actions. The browser extension UI and live Ollama
responses are not covered by automated tests; verify them manually in Chrome.

## Limitations

- Detection heuristics and local LLM output can be wrong; treat flags as hints.
- The cancel-journey planner returns a plan only; review steps before use.
- The test site and AI features are for local demonstration, not financial or
  legal advice.
