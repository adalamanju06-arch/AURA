# AURA

Autonomous Unified Reasoning Agents is a single-user local workspace for delegating a task to language model agents, reviewing their work and saving results. It implements the first working slice of the Level 2 autonomy design.

## Open AURA

Visit [the dashboard](http://127.0.0.1:8000) and [the API explorer](http://127.0.0.1:8000/docs). Use one server at a time for the same database.

### Docker Desktop on Windows

Start Docker Desktop with Linux containers and start Ollama on Windows. Run these commands from the project folder in PowerShell.

| Action | Command |
| --- | --- |
| Deploy or rebuild after code changes | `docker compose up -d --build --wait` |
| Check container health and ports | `docker compose ps` |
| View recent logs | `docker compose logs --tail 50 aura` |
| Stop after running tasks finish | `docker compose stop` |
| Start the stopped container | `docker compose start --wait` |

The service binds to 127.0.0.1 on port 8000. It restarts when Docker starts unless you explicitly stop it. The container reads the existing database and exports from the project's `data` folder. Rebuilding the image preserves that folder. Ollama runs on Windows and the container reaches it through `host.docker.internal:11434`. The [health check](http://127.0.0.1:8000/health) checks the API and database. Check [model discovery](http://127.0.0.1:8000/api/models) separately.

### Hybrid Vercel dashboard

The optional hybrid dashboard is deployed at [aura-tan-nine.vercel.app](https://aura-tan-nine.vercel.app). It hosts the React interface on Vercel while Docker, SQLite, Ollama and Qwen stay on your laptop. The dashboard does not contain the local API key.

The Cloudflare Quick Tunnel is temporary and its hostname can change after a restart. Keep Docker Desktop and Ollama running, then run this from the project folder:

```powershell
python remote.py start --origin https://aura-tan-nine.vercel.app
```

The command writes a private key to `.aura-remote/Connection.txt`. Paste that key into the hosted dashboard. The gateway accepts only that production origin and the matching key. It forwards the allowlisted API routes, adds no public host port, and does not log request content. Use `python remote.py rotate` to invalidate the current key and create a new one. Use `python remote.py stop` to stop the gateway and tunnel. `Refresh-AURA-Key.cmd` opens the current key locally.

Quick Tunnels are intended for testing and development. Anyone with the complete key can use the connected workspace while the tunnel is running. Treat the key like a password and rotate it after sharing or if it may have been exposed. For a stable public deployment, use a named Cloudflare Tunnel with an access policy and add authentication to the AURA workspace.

### Native Windows alternative

Stop the Docker service before using **Start-AURA.cmd**. The launcher uses Python and Node.js for setup. It installs Python dependencies on its first run and builds the frontend if missing. Stop a foreground server with Ctrl+C.

Start Ollama with at least one installed local model for AI output. The app discovers models at `http://127.0.0.1:11434`. To use another trusted Ollama endpoint, set `OLLAMA_URL` before launching. Model prompts and any attached context go to that endpoint. The explicit Demo option simulates the handoffs without calling a model.

To use **Qwen3 8B**, run `ollama pull qwen3:8b` once if it is missing from `ollama list`. Select **New task → Task model → qwen3:8b**. You can also select it in **Settings → Default model** or assign it to individual agents in **Workforce**. An agent's preferred model overrides the task model. Qwen3 runs with thinking disabled because its internal reasoning can otherwise use the entire response budget on short agent calls. Other model families keep their Ollama defaults.

The dashboard opens with illustrative records and charts. Click **Sample data ×** to hide them. Submitting a task also hides them. Settings can restore them. Samples are separate from stored tasks and cannot authorize exports.

## Try a task

1. Choose **New task**. Enter “Draft a one-page project kickoff checklist with headings for goals, risks and next steps.”
2. Choose a model, optionally assign specialists, and check **Request approval to save a local Markdown export**.
3. Select **Run task**. Open Task Center to inspect the plan, handoffs, draft and reviewer feedback. You can close the dialog while the task runs.
4. Review the result under Approvals. Approval writes a new Markdown file to `data/exports/<task-id>.md`. Declining leaves the result in task history. Both decisions are final for that run.
5. Download Markdown or PowerPoint, or use **Save to memory**. Choose that memory in a future task to include its text as context. Removing a memory leaves the original task intact.

**Web research** is optional. Enter a separate public query and approve it before submission. Only that query is passed to the search library. The Research agent receives up to five search snippets with URLs. Check those sources before relying on the report. Search availability varies by provider. If no snippets are returned, use **New run** and try a different query.

**Attachments** support one file up to 5 MB. PDF extraction reads up to 30 pages of selectable text. DOCX reads paragraphs and PPTX reads text frames. Text and code must use UTF-8. Extracted text is limited to 12,000 characters. CSV analysis includes statistics for numeric columns among the first 50 and a text preview. Images require a compatible vision model. Raw attachment bytes are not saved in the task database, but derived content can appear in logs and results. Reattach files when starting a new run.

## How the agents work

FastAPI queues one task at a time. A LangGraph workflow asks the Manager to select specialists, generates a plan and passes findings between agents. Reporting drafts the response. The Execution role is limited to the approved local export.

### Verification

Open a completed task and expand its review above the result to see how it was checked.

- **Checked with exact arithmetic** means the verifier computed the result directly from the request. Try “Calculate the total and average of 12, 18 and 30. Give only two labeled numbers.” The result is 60 and 20. Supported requests include sums, averages, medians, counts, minima, maxima, percentages such as “15% of 80” and expressions using parentheses and the four basic operations. Decimals are treated exactly. Repeating decimals are shown as fractions. Division by zero produces a warning.
- **Model review** applies to other requests, including mixed instructions, tasks with reference material and numbers embedded in prose. The model must identify a specific requirement and quote the corresponding draft text to request one revision. AURA checks the quotes against the original text. A model can still misunderstand a requirement or miss a factual error.
- **Review incomplete** means the reviewer was unavailable or returned invalid feedback twice. AURA keeps the draft for manual review. A completed task can have a warning. Export approval is a separate decision.

Use **Workforce** to edit responsibilities and choose a per-agent model or add a custom specialist. **Model Lab** compares installed local models on a prompt with an expected answer. It records exact matches ignoring case, latency and token count. Automatic selection ranks tested models by match rate and then mean latency. Without results it uses the first available model. You can override the selection in Settings or on a task. One benchmark is a narrow signal. Local inference has no metered API fee and the app does not estimate electricity costs.

## Development

Use Python 3.12 or later and a recent Node.js 22 or later. In PowerShell from the project root, run

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

For frontend development run `npm.cmd run dev` in a second terminal. Vite proxies API requests to port 8000. Rebuild after frontend changes to update the version served by FastAPI. Run the integration tests with

```powershell
.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The tests use temporary storage and mock inference and search. They check exact calculations, malformed and unsupported reviews, delegation, feedback, approval replay, denial, search consent, memory and failure handling.

## Scope

This version uses SQLite in `data/aura.db` (override the directory with `AURA_DATA`). Restarting the server marks interrupted jobs failed so they can be rerun. Use it on a trusted local machine. It has no account authentication or multi-user isolation.

Agents can draft code and documents. The app does not run generated code, send emails, publish applications, delete user files, make purchases or modify external databases. Audio and video ingestion, sandboxed execution, MCP tools, hosted model providers, vector retrieval and distributed workers are future extensions. The generated PowerPoint is a text deck derived from report headings and paragraphs.
