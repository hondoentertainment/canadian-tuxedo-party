#!/usr/bin/env python3
"""Smoke-test production pages and APIs."""

from __future__ import annotations

import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("SITE_URL", "https://canadian-tuxedo-party.vercel.app")

PAGES = [
    "/",
    "/gallery.html",
    "/vote.html",
    "/ice-breaker.html",
    "/name-that-canadian.html",
    "/poll.html",
    "/host.html",
    "/qr.html",
    "/manifest.json",
    "/assets/poster.png",
    "/assets/poster.webp",
    "/assets/poster-hero.jpg",
    "/assets/app-icon.png",
]

APIS = ["/api/status", "/api/vote", "/api/photos"]


def fetch(url: str, **kwargs) -> tuple[int, bytes]:
    req = urllib.request.Request(url, **kwargs)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()


def main() -> int:
    failed = 0

    for path in PAGES:
        status, _ = fetch(f"{BASE}{path}")
        ok = status == 200
        print(f"{'OK' if ok else 'FAIL'} {status} {path}")
        if not ok:
            failed += 1

    for path in APIS:
        status, body = fetch(f"{BASE}{path}")
        ok = status == 200
        print(f"{'OK' if ok else 'FAIL'} {status} {path} {body[:120]!r}")
        if not ok:
            failed += 1

    # Reading the poll without a code must be refused. Nothing is submitted, so
    # the check leaves no fake answers among the guests' ones.
    status, _ = fetch(f"{BASE}/api/poll")
    ok = status == 401
    print(f"{'OK' if ok else 'FAIL'} {status} /api/poll refuses without a code")
    if not ok:
        failed += 1

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
