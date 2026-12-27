"""Lightweight ASGI request helper for testing FastAPI without external httpx."""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlencode

import anyio


def asgi_request(
    app: Any,
    method: str,
    path: str,
    *,
    query: Optional[Dict[str, Any]] = None,
    json_body: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
    raw_body: Optional[bytes] = None,
) -> Tuple[int, Dict[str, str], bytes]:
    """Execute an HTTP request directly against an ASGI app and return (status, headers, body)."""
    query_string = urlencode(query or {}).encode("utf-8")
    req_headers: List[Tuple[bytes, bytes]] = []

    body = raw_body or b""
    if json_body is not None:
        body = json.dumps(json_body).encode("utf-8")
        req_headers.append((b"content-type", b"application/json"))

    for k, v in (headers or {}).items():
        req_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))
    req_headers.append((b"content-length", str(len(body)).encode("latin-1")))

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "scheme": "http",
        "path": path,
        "raw_path": path.encode("utf-8"),
        "query_string": query_string,
        "headers": req_headers,
        "client": ("127.0.0.1", 50000),
        "server": ("testserver", 80),
    }

    sent_body = False
    response_done = anyio.Event()
    status_code = 500
    resp_headers: Dict[str, str] = {}
    resp_chunks: List[bytes] = []

    async def receive() -> Dict[str, Any]:
        nonlocal sent_body
        if not sent_body:
            sent_body = True
            return {"type": "http.request", "body": body, "more_body": False}
        await response_done.wait()
        return {"type": "http.disconnect"}

    async def send(message: Dict[str, Any]) -> None:
        nonlocal status_code, resp_headers
        if message["type"] == "http.response.start":
            status_code = int(message["status"])
            resp_headers = {
                k.decode("latin-1").lower(): v.decode("latin-1")
                for k, v in message.get("headers", [])
            }
        elif message["type"] == "http.response.body":
            resp_chunks.append(message.get("body", b""))
            if not message.get("more_body", False):
                response_done.set()

    async def _run() -> None:
        await app(scope, receive, send)

    anyio.run(_run)
    return status_code, resp_headers, b"".join(resp_chunks)


def build_multipart_body(
    fields: Dict[str, str],
    file_field: str,
    filename: str,
    file_bytes: bytes,
    file_mime: str,
) -> Tuple[bytes, str]:
    """Construct a valid multipart/form-data payload and Content-Type header."""
    boundary = f"----WasteWatchBoundary{uuid.uuid4().hex}"
    parts: List[bytes] = []

    for key, val in fields.items():
        parts.append(
            (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{key}"\r\n\r\n'
                f"{val}\r\n"
            ).encode("utf-8")
        )

    parts.append(
        (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="{file_field}"; filename="{filename}"\r\n'
            f"Content-Type: {file_mime}\r\n\r\n"
        ).encode("utf-8")
        + file_bytes
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode("utf-8"))
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"
