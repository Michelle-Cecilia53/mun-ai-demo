"""Download the authenticated delegate JSONL export without exposing a session on the command line."""
import argparse
import os
from pathlib import Path
from urllib.parse import quote, urlsplit
import httpx

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("conference_id")
    parser.add_argument("output", type=Path)
    parser.add_argument("--base-url", default="http://127.0.0.1:3000")
    args = parser.parse_args()
    token = os.getenv("MUN_SESSION_TOKEN")
    if not token:
        parser.error("Set MUN_SESSION_TOKEN to a valid session in your private shell")
    url = urlsplit(args.base_url)
    secure = url.scheme == "https"
    if not secure and not (url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1", "::1"}):
        parser.error("Use HTTPS for a remote MUN.AI instance")
    cookie = "__Host-mun_session" if secure else "mun_session"
    endpoint = f"{args.base_url.rstrip('/')}/api/v1/conferences/{quote(args.conference_id,safe='')}/delegate/export"
    response = httpx.get(endpoint, cookies={cookie:token}, follow_redirects=False, timeout=20)
    if response.status_code != 200 or "application/x-ndjson" not in response.headers.get("content-type",""):
        parser.exit(1,f"Export failed (HTTP {response.status_code})\n")
    args.output.write_bytes(response.content)

if __name__ == "__main__":
    main()
