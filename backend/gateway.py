"""Authenticated, API-only entry point for the optional hybrid deployment."""

import os
import re
import secrets
from pathlib import Path

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

ROUTES = {
    "GET": re.compile(r"state|models|tasks/[0-9a-f]{32}/slides"),
    "POST": re.compile(r"agents|tasks|benchmarks|tasks/[0-9a-f]{32}/decision|memory/[0-9a-f]{32}"),
    "DELETE": re.compile(r"memory/[0-9a-f]{32}"),
}
MAX_BODY = 7_100_000


def create_gateway(origin: str, password: str):
    if not re.fullmatch(r"https://[a-z0-9-]+\.vercel\.app", origin):
        raise ValueError("Set the production AURA dashboard origin.")
    if not re.fullmatch(r"[a-f0-9]{64}", password):
        raise ValueError("A 32-byte hexadecimal gateway key is required.")

    app = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
    app.add_middleware(
        CORSMiddleware, allow_origins=[origin], allow_methods=list(ROUTES),
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.api_route("/api/{path:path}", methods=list(ROUTES))
    async def forward(path: str, request: Request):
        headers = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}
        auth = request.headers.get("authorization", "").encode()
        if request.headers.get("origin") != origin or not secrets.compare_digest(
            auth, ("Bearer " + password).encode()
        ):
            return Response(status_code=401, headers=headers)
        if not ROUTES[request.method].fullmatch(path):
            return Response(status_code=404, headers=headers)
        body = bytearray()
        async for chunk in request.stream():
            if len(body) + len(chunk) > MAX_BODY:
                return Response(status_code=413, headers=headers)
            body.extend(chunk)
        try:
            async with httpx.AsyncClient(timeout=250, trust_env=False) as client:
                result = await client.request(
                    request.method, "http://aura:8000/api/" + path,
                    headers={"Host": "localhost", "Content-Type": "application/json"},
                    content=bytes(body),
                )
        except httpx.HTTPError:
            return Response(status_code=502, headers=headers)
        if result.status_code >= 500 or result.is_redirect:
            return Response(status_code=502, headers=headers)
        headers["Content-Type"] = result.headers.get("content-type", "application/octet-stream")
        return Response(result.content, status_code=result.status_code, headers=headers)

    return app

def gateway():
    return create_gateway(os.environ["AURA_ORIGIN"], Path("/run/secrets/access").read_text().strip())

