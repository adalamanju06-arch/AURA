"""Manage AURA's optional remote gateway without printing the connection key."""

import argparse
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import time

ROOT = Path(__file__).resolve().parent
PRIVATE = ROOT / ".aura-remote"


def docker(*args, capture=False):
    process = subprocess.run(["docker", *args], cwd=ROOT, check=True, text=True,
                             stdout=subprocess.PIPE if capture else None,
                             stderr=subprocess.STDOUT if capture else None)
    return process.stdout


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["start", "key", "rotate", "stop"])
    parser.add_argument("--origin")
    args = parser.parse_args()
    if os.name == "nt" and not shutil.which("docker"):
        folder = Path(os.environ["LOCALAPPDATA"]) / "Programs/DockerDesktop/resources/bin"
        os.environ["PATH"] = str(folder) + os.pathsep + os.environ["PATH"]

    PRIVATE.mkdir(mode=0o700, exist_ok=True)
    origin_file = PRIVATE / "origin"
    password_file = PRIVATE / "password"
    connection = PRIVATE / "Connection.txt"
    if args.origin and args.action == "start":
        if not re.fullmatch(r"https://[a-z0-9-]+\.vercel\.app", args.origin):
            parser.error("Provide the HTTPS production origin without a trailing slash.")
        origin_file.write_text(args.origin)
    if not origin_file.exists():
        parser.error("Run start with --origin first.")
    os.environ["AURA_ORIGIN"] = origin_file.read_text().strip()
    compose = ["compose", "-f", "compose.yaml", "-f", "compose.hybrid.yaml"]
    if args.action == "stop":
        docker(*compose, "stop", "tunnel", "gateway")
        return
    if args.action in ("start", "rotate"):
        if not password_file.exists() or args.action == "rotate":
            password_file.write_text(secrets.token_hex(32))
            password_file.chmod(0o600)
        flags = ["--force-recreate"] if args.action == "rotate" else []
        docker(*compose, "up", "-d", "--no-deps", *flags, "gateway")
        docker(*compose, "up", "-d", "--no-deps", "tunnel")
    container = docker(*compose, "ps", "-q", "tunnel", capture=True).strip()
    if not container:
        raise SystemExit("Tunnel is stopped. Run python remote.py start.")
    for _ in range(35):
        start = docker("inspect", "--format", "{{.State.StartedAt}}", container, capture=True).strip()
        logs = docker("logs", "--since", start, container, capture=True)
        found = re.search(r"https://([a-z0-9-]+)\.trycloudflare\.com\b", logs)
        if found and "Registered tunnel connection" in logs:
            connection.write_text(found[1] + "." + password_file.read_text().strip())
            connection.chmod(0o600)
            print("Connection key ready in", connection)
            return
        time.sleep(2)
    raise SystemExit("Tunnel is not ready. Check Docker logs and run python remote.py key again.")


if __name__ == "__main__":
    main()
