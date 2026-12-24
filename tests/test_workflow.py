import base64
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import engine, store
from backend.main import app

PASS = '{"pass":true,"feedback":"Matches the request.","requirement":"","evidence":""}'


class Workflow(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.enterContext(patch.object(store, "ROOT", Path(root.name)))
        self.enterContext(patch.object(engine, "models", return_value=["local"]))
        self.client = self.enterContext(TestClient(app))

    def task(self, prompt="Summarize sales", **kwargs):
        response = self.client.post("/api/tasks", json=dict(prompt=prompt, model="local", **kwargs))
        self.assertEqual(response.status_code, 202)
        for _ in range(100):
            t = store.read("tasks", response.json()["id"])
            if t["status"] not in ("Running", "Queued"):
                return t
            time.sleep(0.03)
        self.fail("Task did not finish")

    def test_revision_approval_and_memory(self):
        outputs = ['{"agents":["Unknown","Execution"]}', 'Plan', 'Analysis', 'First draft',
                   '{"pass":false,"feedback":"Use exact figures","requirement":"Summarize sales","evidence":"First draft"}',
                   'Total sales 42', PASS]
        with patch.object(engine, "generate", side_effect=[(v, 3) for v in outputs]) as gen:
            t = self.task(export=True, filename="sales.csv",
                          content=base64.b64encode(b"sales\n12\n30").decode())
        self.assertEqual(t["status"], "Approval")
        self.assertFalse(t["warning"])
        self.assertIn("sum 42", gen.call_args_list[2].args[2])
        self.assertIn("Use exact figures", gen.call_args_list[5].args[2])
        self.assertNotIn("Execution", t["team"])
        self.assertEqual(t["tokens"], 21)
        path = store.ROOT / "exports" / (t["id"] + ".md")
        self.assertFalse(path.exists())
        endpoint = "/api/tasks/" + t["id"] + "/decision"
        self.assertEqual(self.client.post(endpoint, json={"approve": True}).status_code, 200)
        self.assertEqual(self.client.post(endpoint, json={"approve": True}).status_code, 409)
        self.assertEqual(path.read_text(), "Total sales 42")
        memory = "/api/memory/" + t["id"]
        self.assertEqual(self.client.post(memory).json()["result"], "Total sales 42")
        self.client.delete(memory)
        self.assertEqual(store.read("memory"), [])
        self.assertEqual(store.read("tasks", t["id"])["result"], "Total sales 42")

    def test_denial_never_writes(self):
        with patch.object(engine, "generate", return_value=(PASS, 1)):
            t = self.task(export=True)
        endpoint = "/api/tasks/" + t["id"] + "/decision"
        self.assertFalse(self.client.post(endpoint, json={"approve": False}).json()["exported"])
        self.assertEqual(self.client.post(endpoint, json={"approve": True}).status_code, 409)
        self.assertFalse((store.ROOT / "exports").exists())

    def test_model_failure_is_visible(self):
        with patch.object(engine, "generate", side_effect=ValueError("Empty answer")) as gen:
            t = self.task(export=True)
        self.assertEqual(gen.call_count, 2)
        self.assertEqual(t["status"], "Failed")
        self.assertFalse((store.ROOT / "exports").exists())

    def test_search_requires_explicit_query_permission(self):
        with patch.object(engine, "search", return_value="Search result") as web:
            denied = self.client.post("/api/tasks", json=dict(
                prompt="research this", model="local", query="test query"))
            self.assertEqual(denied.status_code, 422)
            web.assert_not_called()
            with patch.object(engine, "generate", return_value=(PASS, 1)):
                t = self.task(query="test query", allow_search=True)
            self.assertEqual(t["status"], "Completed")
            web.assert_called_once_with("test query")

    def test_exact_result_overrides_wrong_draft_and_still_requires_approval(self):
        prompt = ("AURA browser check: Calculate the total and average of 12, 18 and 30. "
                  "Give only two labeled numbers.")
        outputs = ['{"agents":[]}', "Plan", "Total: 60, Average: 30"]
        with patch.object(engine, "generate", side_effect=[(v, 1) for v in outputs]):
            t = self.task(prompt, export=True)
        self.assertEqual(t["status"], "Approval")
        self.assertFalse(t["warning"])
        self.assertEqual(t["verification"]["status"], "verified")
        self.assertEqual(t["result"].split(), ["Total:", "60", "Average:", "20"])
        self.assertEqual(t["tokens"], 3)
        self.assertFalse((store.ROOT / "exports").exists())
        self.client.post("/api/tasks/" + t["id"] + "/decision", json={"approve": True})
        self.assertEqual((store.ROOT / "exports" / (t["id"] + ".md")).read_text(), t["result"])

    def test_unfounded_rejection_retries_review_without_rewriting(self):
        rejection = ('{"pass":false,"feedback":"Use bullets","requirement":"Use bullet points",'
                     '"evidence":"Sales grew"}')
        replies = ['{"agents":[]}', "Plan", "Sales grew", rejection, PASS]
        with patch.object(engine, "generate", side_effect=[(r, 1) for r in replies]):
            t = self.task()
        self.assertEqual(t["result"], "Sales grew")
        self.assertEqual(t["verification"]["status"], "passed")
        self.assertEqual([log["agent"] for log in t["logs"]].count("Reporting"), 1)

    def test_bad_verdict_cannot_silently_pass_or_trigger_a_rewrite(self):
        replies = ['{"agents":[]}', "Plan", "Sales grew", "not JSON", '{"pass":"true"}']
        with patch.object(engine, "generate", side_effect=[(r, 1) for r in replies]):
            t = self.task()
        self.assertTrue(t["warning"])
        self.assertEqual(t["result"], "Sales grew")
        self.assertEqual(t["verification"]["status"], "unverified")
