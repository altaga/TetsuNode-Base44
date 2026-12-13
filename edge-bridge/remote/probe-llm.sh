#!/bin/bash
set -euo pipefail
echo "==== health ===="
curl -sS http://127.0.0.1:8000/v1/health
echo
echo "==== capabilities ===="
curl -sS http://127.0.0.1:8000/v1/board/capabilities || true
echo
echo "==== judges env (allowlist only) ===="
docker inspect judges-board --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | awk -F= '
    $1=="LLM_MODE" {print "LLM_MODE=" $2}
    $1=="OLLAMA_MODEL" {print "OLLAMA_MODEL=" ($2=="" ? "(empty)" : $2)}
    $1=="OLLAMA_URL" {print "OLLAMA_URL=" ($2=="" ? "(empty)" : "set")}
    $1=="NEAR_NETWORK" {print "NEAR_NETWORK=" $2}
    $1=="DESK_CLOUD_URL" {
      gsub(/^https?:\/\//,"",$2); split($2,a,"/");
      print "DESK_CLOUD_URL_HOST=" a[1]
    }
  '
echo "==== kiro env (allowlist) ===="
docker inspect kirodesk-node --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | awk -F= '
    $1=="KIRO_ENGINE_MODE" {print "KIRO_ENGINE_MODE=" $2}
    $1=="KIRODESK_LOCAL_INFERENCE" {print "KIRODESK_LOCAL_INFERENCE=" $2}
    $1=="CLOUD_URL" {
      gsub(/^https?:\/\//,"",$2); split($2,a,"/");
      print "CLOUD_URL_HOST=" a[1]
    }
  '
echo "==== emu env (allowlist) ===="
docker inspect board-emu-natasha --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | awk -F= '
    $1=="LLM_MODE" {print "LLM_MODE=" $2}
    $1=="CLOUD_URL" {
      gsub(/^https?:\/\//,"",$2); split($2,a,"/");
      print "CLOUD_URL_HOST=" a[1]
    }
  '
