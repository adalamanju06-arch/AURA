import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager, closing
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import engine, files, store


@asynccontextmanager
async def lifespan(app):
    store.init()
    with ThreadPoolExecutor(max_workers=1) as pool:
        app.state.pool = pool
        yield


app = FastAPI(title="AURA", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class Task(Input):
    prompt: str = Field(min_length=1, max_length=4000)
    model: str
    assigned: list[str] = Field(default_factory=list, max_length=5)
    export: bool = False
    filename: str = Field(default="", max_length=250)
    content: str = Field(default="", max_length=7000000)
    memory: str = ""
    query: str = Field(default="", max_length=300)
    allow_search: bool = False


class Agent(Input):
    name: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9 _-]{1,30}$")
    role: str = Field(min_length=3, max_length=600)
    model: str = ""


class Decision(Input):
    approve: bool


class Benchmark(Input):
    model: str
    prompt: str = Field(min_length=1, max_length=1500)
    expected: str = Field(min_length=1, max_length=300)


def get(kind, key):
    item = store.read(kind, key)
    if not item:
        raise HTTPException(404, "Item not found")
    return item


@app.get("/health")
def health():
    with closing(store.connect()) as db:
        db.execute("SELECT 1 FROM items LIMIT 1").fetchone()
    return {"status": "ok"}


@app.get("/api/models")
def available():
    return engine.models()


@app.get("/api/state")
def state():
    return {k: store.read(k) for k in ("tasks", "agents", "memory", "benchmarks")}


@app.post("/api/agents")
def agent(a: Agent):
    if a.model and a.model not in engine.models():
        raise HTTPException(422, "Choose an installed model.")
    if any(r["name"].lower() == a.name.lower() and r["name"] != a.name for r in store.read("agents")):
        raise HTTPException(409, "An agent already uses that name.")
    return store.write("agents", a.name, a.model_dump())


@app.post("/api/tasks", status_code=202)
def submit(value: Task):
    if value.query and (not value.allow_search or value.model == engine.DEMO):
        raise HTTPException(422, "A web query requires approval and a local model.")
    if value.model != engine.DEMO and value.model not in engine.models():
        raise HTTPException(422, "Model unavailable. Check Ollama or select Demo.")
    for name in value.assigned:
        if name in ("Manager", "Planning", "Reporting", "Verification", "Execution", "Vision"):
            raise HTTPException(422, "Select a specialist.")
        get("agents", name)
    required, text, image = None, "", None
    if value.filename:
        try:
            required, text, image = files.extract(value.filename, value.content)
        except Exception as exc:
            raise HTTPException(422, "Cannot read this file. Use UTF-8 text, CSV, PDF, DOCX, PPTX or an image up to 5 MB.") from exc
    if value.memory:
        text += "\nPrevious result:\n" + get("memory", value.memory)["result"][:4000]
    key = uuid4().hex
    task = dict(**value.model_dump(exclude={"content"}), id=key, title=value.prompt.splitlines()[0][:85],
                created=time.time(), status="Queued", logs=[], team=[], current="", tokens=0, result="")
    store.write("tasks", key, task)
    app.state.pool.submit(engine.run, task.copy(), text, image, required)
    return {"id": key}


@app.post("/api/tasks/{key}/decision")
def decide(key: str, decision: Decision):
    with closing(store.connect()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        task = store.read("tasks", key, db)
        if not task or task["status"] != "Approval":
            raise HTTPException(409, "No pending approval for this task.")
        if decision.approve:
            path = store.ROOT / "exports" / (task["id"] + ".md")
            path.parent.mkdir(exist_ok=True)
            with path.open("x", encoding="utf-8") as out:
                out.write(task["result"])
        task.update(status="Completed", exported=decision.approve)
        task["logs"].append(dict(agent="Execution", at=time.time(),
            detail="Saved approved export" if decision.approve else "Export declined"))
        return store.write("tasks", key, task, db)


@app.get("/api/tasks/{key}/slides")
def presentation(key: str):
    task = get("tasks", key)
    if not task["result"]:
        raise HTTPException(409, "No draft available.")
    return Response(files.slides(task),
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        headers={"Content-Disposition": f'attachment; filename="aura-{task["id"][:8]}.pptx"'})


@app.post("/api/memory/{key}")
def remember(key: str):
    task = get("tasks", key)
    if task["status"] != "Completed":
        raise HTTPException(409, "Choose a completed task.")
    return store.write("memory", key, {k: task[k] for k in ("id", "title", "result")})


@app.delete("/api/memory/{key}")
def forget(key: str):
    return store.write("memory", key, None)


@app.post("/api/benchmarks")
def benchmark(b: Benchmark):
    if b.model not in engine.models():
        raise HTTPException(422, "Model unavailable.")
    start = time.monotonic()
    try:
        answer, tokens = engine.generate(b.model, "Return just the answer without explanation.", b.prompt, 300)
    except Exception as exc:
        raise HTTPException(502, "Model failed to respond.") from exc
    key = uuid4().hex
    return store.write("benchmarks", key, dict(**b.model_dump(), id=key, answer=answer, tokens=tokens,
        seconds=round(time.monotonic()-start, 2), correct=answer.casefold() == b.expected.casefold()))


if Path("dist").is_dir():
    app.mount("/", StaticFiles(directory="dist", html=True))
