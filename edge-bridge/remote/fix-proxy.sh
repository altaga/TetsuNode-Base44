#!/bin/bash
set -euo pipefail
BOARD_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' judges-board)
docker rm -f neardesk-host-proxy >/dev/null 2>&1 || true
docker run -d --name neardesk-host-proxy --restart unless-stopped --network host \
  alpine/socat TCP-LISTEN:8000,bind=127.0.0.1,fork,reuseaddr TCP:${BOARD_IP}:8000 >/dev/null
sleep 1
curl -m 5 -sS http://127.0.0.1:8000/v1/health | head -c 220
echo
echo PROXY_OK
