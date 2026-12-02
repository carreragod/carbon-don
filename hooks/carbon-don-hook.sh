#!/usr/bin/env bash
# carbon-don 统一薄 Hook 转发脚本（Claude Code / agy / 后续任意 Provider 共用）。
#
#   carbon-don-hook.sh --provider claude
#   carbon-don-hook.sh --provider agy
#
# 职责：从 stdin 读原生 Hook JSON → 补 paneId/provider/cwd → HMAC-SHA256 签名 → POST 本机 ingress。
# 铁律：任何失败都绝不拖垮 Agent —— 永远输出 {}（满足 agy stdout JSON 契约）并 exit 0。

set -uo pipefail

PROVIDER=""
while [ $# -gt 0 ]; do
  case "$1" in
    --provider) PROVIDER="${2:-}"; shift 2 ;;
    *) shift ;;
  esac
done

finish() {
  printf '{}\n'
  exit 0
}

[ -n "$PROVIDER" ] || finish

HOME_DIR="${CARBON_DON_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/carbon-don}"

for ENV_FILE in "$HOME_DIR/.env" "$HOME_DIR/.env.local"; do
  if [ -f "$ENV_FILE" ]; then
    while IFS='=' read -r key value; do
      case "$key" in
        HUB_HOST|HUB_PORT|HUB_SECRET)
          value="${value%\"}"; value="${value#\"}"
          value="${value%\'}"; value="${value#\'}"
          export "$key=$value"
          ;;
      esac
    done < <(grep -E '^(HUB_HOST|HUB_PORT|HUB_SECRET)=' "$ENV_FILE" 2>/dev/null)
  fi
done

HOST="${HUB_HOST:-127.0.0.1}"
PORT="${HUB_PORT:-7390}"
SECRET="${HUB_SECRET:-}"

[ -n "$SECRET" ] || finish
command -v curl >/dev/null 2>&1 || finish
command -v jq >/dev/null 2>&1 || finish
command -v openssl >/dev/null 2>&1 || finish

RAW="$(cat)"
[ -n "$RAW" ] || finish
echo "$RAW" | jq -e . >/dev/null 2>&1 || finish

PANE="${TMUX_PANE:-}"
PAYLOAD="$(
  echo "$RAW" | jq -c \
    --arg pane "$PANE" \
    --arg provider "$PROVIDER" \
    --arg cwd "$PWD" \
    '. + {provider: $provider}
       + (if $pane != "" then {paneId: $pane} else {} end)
       + (if (.cwd // "") == "" then {cwd: $cwd} else {} end)'
)" || finish

SIG="sha256=$(printf '%s' "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" -r | cut -d' ' -f1)"

curl -sS --max-time 3 -X POST "http://$HOST:$PORT/ingress" \
  -H 'Content-Type: application/json' \
  -H "X-Carbon-Don-Signature: $SIG" \
  -H "X-Carbon-Don-Provider: $PROVIDER" \
  --data-binary "$PAYLOAD" >/dev/null 2>&1 || true

finish
