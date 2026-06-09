#!/bin/bash
set -e
cd "$(dirname "$0")"
pip install -r requirements.txt --quiet 2>/dev/null || true
exec python3 -m uvicorn main:app --host 0.0.0.0 --port "${PORT:-8080}" --reload --reload-dir .
