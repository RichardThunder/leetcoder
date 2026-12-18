#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
docker build -t leetcoder-judge:1 .
