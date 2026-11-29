#!/bin/bash
set -euo pipefail

SITE_DIR=$(cd "$(dirname "$0")/../../site" && pwd -P)
ENTRY=src/server/adapters/node.js
PORT=${PORT:-4173}
DATA_DIR="$SITE_DIR/.data"
LOG_FILE="$DATA_DIR/server-$PORT.log"
ACTION=${1:-}

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

# Pause on failure so the error stays readable in the terminal.
show_error() {
  local status=$?
  if [[ "$status" != 0 && -t 0 ]]; then
    read -r -p '按回车关闭窗口。' || true
  fi
}
trap show_error EXIT

[[ "$PORT" =~ ^[1-9][0-9]{0,4}$ && "$PORT" -le 65535 ]] || fail 'PORT 必须是 1 到 65535 之间的端口号。'
URL="http://localhost:$PORT"

prepare_runtime() {
  local candidate dir
  # Finder does not always inherit the Node.js path from an interactive shell.
  for candidate in "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node "${NVM_DIR:-$HOME/.nvm}"/versions/node/v*/bin/node; do
    [[ -x "$candidate" ]] || continue
    "$candidate" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' || continue
    dir=$(dirname "$candidate")
    [[ -x "$dir/npm" ]] || continue
    export PATH="$dir:$PATH"
    NODE="$candidate"
    return
  done
  fail '需要 Node.js 24 或更新版本，以及 npm。安装后重新运行脚本。'
}

prepare_dependencies() {
  prepare_runtime
  if [[ ! -f "$SITE_DIR/node_modules/three/build/three.module.js" || ! -f "$SITE_DIR/node_modules/three/build/three.core.js" ]]; then
    printf '%s\n' '正在安装本地依赖…'
    (cd "$SITE_DIR" && npm ci --ignore-scripts --no-audit --no-fund)
  fi
}

listener() {
  /usr/sbin/lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | sort -u || true
}

owns_listener() {
  local pid=$1 cwd executable arguments
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  cwd=$(/usr/sbin/lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p') || return 1
  [[ "$cwd" == "$SITE_DIR" ]] || return 1
  executable=$(/bin/ps -p "$pid" -o comm=) || return 1
  [[ "${executable##*/}" == node ]] || return 1
  arguments=$(/bin/ps -ww -p "$pid" -o args=) || return 1
  [[ "$arguments" == *" $ENTRY" || "$arguments" == *" $SITE_DIR/$ENTRY" ]]
}

start_library() {
  local pid child attempt
  pid=$(listener)
  if [[ -n "$pid" ]]; then
    owns_listener "$pid" || fail "端口 $PORT 正被其他程序占用。可用 PORT=其他端口 启动。"
    printf '灯下已经在运行。%s\n' "$URL"
    return
  fi

  prepare_dependencies
  mkdir -p "$DATA_DIR"
  printf '\n[%s] 启动灯下\n' "$(date '+%Y-%m-%d %H:%M:%S')" >>"$LOG_FILE"
  cd "$SITE_DIR"
  PORT="$PORT" nohup "$NODE" "$ENTRY" </dev/null >>"$LOG_FILE" 2>&1 &
  child=$!
  for ((attempt = 0; attempt < 50; attempt++)); do
    if [[ $(listener) == "$child" ]] && /usr/bin/curl --noproxy '*' --fail --silent --max-time 1 "http://127.0.0.1:$PORT/" > /dev/null; then
      printf '灯下已启动。%s\n日志在 %s\n' "$URL" "$LOG_FILE"
      return
    fi
    kill -0 "$child" 2>/dev/null || break
    sleep .2
  done
  fail "启动未确认成功，请查看日志 $LOG_FILE"
}

stop_library() {
  local pid attempt
  pid=$(listener)
  if [[ -z "$pid" ]]; then
    printf '灯下未在端口 %s 运行。\n' "$PORT"
    return
  fi
  owns_listener "$pid" || fail "端口 $PORT 的监听进程无法确认为灯下，已取消停止操作。"
  kill -TERM "$pid" || fail '无法停止灯下，请检查进程权限。'
  for ((attempt = 0; attempt < 50; attempt++)); do
    if ! kill -0 "$pid" 2>/dev/null || [[ $(listener) != "$pid" ]]; then
      printf '灯下已停止。端口 %s 已释放。\n' "$PORT"
      return
    fi
    sleep .2
  done
  fail '灯下还在关闭连接，等待几秒后可再次查看。'
}

case "$ACTION" in
  build)
    prepare_dependencies
    (cd "$SITE_DIR" && npm run build)
    printf '编译打包完成。产物在 %s/dist\n' "$SITE_DIR"
    ;;
  start) start_library ;;
  stop) stop_library ;;
  restart)
    prepare_dependencies
    stop_library
    start_library
    ;;
  *) fail '请使用编译打包、启动、停止或重启的 .sh 脚本。' ;;
esac
