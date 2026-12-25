import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from backend.gateway import create_gateway


class GatewayTest(unittest.TestCase):
    def setUp(self):
        self.origin = "https://test-aura.vercel.app"
        self.key = "a" * 64
        self.headers = {"Origin": self.origin, "Authorization": "Bearer " + self.key}
        self.client = self.enterContext(TestClient(create_gateway(self.origin, self.key)))

    def test_reject_before_contacting_api(self):
        with patch.object(httpx.AsyncClient, "request") as proxy:
            for headers in ({}, {"Origin": self.origin}, self.headers | {"Origin": "https://other.vercel.app"},
                            self.headers | {"Authorization": "Bearer wrong"}):
                self.assertEqual(self.client.get("/api/state", headers=headers).status_code, 401)
            for path in ("/docs", "/openapi.json", "/api/health", "/api/tasks", "/api/anything"):
                self.assertEqual(self.client.get(path, headers=self.headers).status_code, 404)
            proxy.assert_not_called()

    def test_preflight_and_forward(self):
        preflight = self.client.options("/api/tasks", headers={
            "Origin": self.origin, "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type, authorization"})
        self.assertEqual(preflight.headers["access-control-allow-origin"], self.origin)
        reply = httpx.Response(202, json={"id": "abc"})
        with patch.object(httpx.AsyncClient, "request", return_value=reply) as proxy:
            response = self.client.post("/api/tasks", headers=self.headers, json={"prompt": "test"})
            self.assertEqual(response.status_code, 202)
            self.assertEqual(response.json()["id"], "abc")
            self.assertIn("no-store", response.headers["cache-control"])
            self.assertEqual(proxy.call_args.args, ("POST", "http://aura:8000/api/tasks"))
            self.assertEqual(proxy.call_args.kwargs["headers"], {"Host":"localhost", "Content-Type":"application/json"})
    def test_fail_closed(self):
        with self.assertRaises(ValueError):
            create_gateway("*", self.key)
        with self.assertRaises(ValueError):
            create_gateway(self.origin, "")

