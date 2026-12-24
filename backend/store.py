import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

ROOT = Path(os.getenv("AURA_DATA", "data"))
ROLES = {
    "Manager": "Select the specialists needed to meet the objective.",
    "Planning": "Break the objective into a concise, actionable plan.",
    "Research": "Synthesize available evidence. Flag uncertainty and missing sources.",
    "Coding": "Write working code and explain how to run and test it.",
    "Data Analyst": "Analyze the supplied data and quantify the findings.",
    "Vision": "Describe and interpret the supplied image.",
    "Document": "Extract relevant facts from the supplied material.",
    "Verification": "Check the draft against the objective and identify concrete errors.",
    "Execution": "Save approved deliverables to the local exports directory.",
    "Reporting": "Produce the complete final deliverable in Markdown."
}


def connect():
    return sqlite3.connect(ROOT / "aura.db", timeout=10)


def init():
    ROOT.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS items (kind TEXT, id TEXT, body TEXT, PRIMARY KEY(kind,id))")
        for name, role in ROLES.items():
            body = dict(name=name, role=role, model="")
            db.execute("INSERT OR IGNORE INTO items VALUES ('agents',?,?)", (name, json.dumps(body)))
        for t in read("tasks", db=db):
            if t["status"] in ("Running", "Queued"):
                t.update(status="Failed", error="Server restarted. Run this task again.")
                write("tasks", t["id"], t, db)


def read(kind, key=None, db=None):
    if db is None:
        with closing(connect()) as con:
            return read(kind, key, con)
    if key is None:
        return [json.loads(row[0]) for row in db.execute(
            "SELECT body FROM items WHERE kind=? ORDER BY rowid DESC", (kind,))]
    row = db.execute("SELECT body FROM items WHERE kind=? AND id=?", (kind, key)).fetchone()
    return json.loads(row[0]) if row else None


def write(kind, key, obj, db=None):
    if db is None:
        with closing(connect()) as con, con:
            return write(kind, key, obj, con)
    if obj is None:
        db.execute("DELETE FROM items WHERE kind=? AND id=?", (kind, key))
    else:
        db.execute("INSERT INTO items VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body",
                   (kind, key, json.dumps(obj)))
    return obj
