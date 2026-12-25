#!/bin/bash
# 画面の確認に使う小さなサーバー（http://localhost:8123）を、動いていなければ始める
cd "$(dirname "$0")/../.." || exit 1
curl -s -o /dev/null http://localhost:8123/index.html || { nohup python3 -m http.server 8123 >/dev/null 2>&1 & sleep 1; }
curl -s http://localhost:8123/js/main.js | cmp -s - js/main.js || { echo "8123 番を別のフォルダのサーバーが使っている"; exit 1; }
