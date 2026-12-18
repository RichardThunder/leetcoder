#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
port="${LEETCODER_PORT:-18765}"
if [[ ! -x .venv/bin/python ]]; then
    python3 -m venv .venv
fi
if [[ ! -f .venv/.requirements || requirements.txt -nt .venv/.requirements ]]; then
    .venv/bin/python -m pip install -r requirements.txt
    touch .venv/.requirements
fi
if [[ ! -f web/dist/index.html ]] || [[ -n "$(find web/src web/public web/index.html web/package*.json web/vite.config.ts -type f -newer web/dist/index.html -print -quit)" ]]; then
    (
        cd web
        if [[ ! -f node_modules/.package-lock.json || package-lock.json -nt node_modules/.package-lock.json ]]; then
            npm ci --no-fund --no-audit
        fi
        npm run build
    )
fi
if docker info >/dev/null 2>&1; then
    if ! docker image inspect leetcoder-judge:1 >/dev/null 2>&1 || [[ ! -f .venv/.judge ]] || [[ -n "$(find judge/Dockerfile judge/worker.py judge/judge.cpp judge/judge.hpp -newer .venv/.judge -print -quit)" ]]; then
        ./judge/prepare.sh
        touch .venv/.judge
    fi
else
    echo "未检测到可用的 Docker，判题暂不可用。启动 Docker 后请重新运行 ./start.sh。" >&2
fi
echo "LeetCoder  http://127.0.0.1:$port"
exec .venv/bin/python -m uvicorn api.main:app --host 127.0.0.1 --port "$port"
