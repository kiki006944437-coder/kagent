#!/bin/bash

LOG_FILE="claude_output.log"
TIMEOUT_SECONDS=600  # 10分钟 = 600秒
PID_FILE="claude.pid"
TAIL_PID="" # 用于记录 tail 进程的 PID
# ⚠️ 在这里修改你需要 Claude 执行的具体任务
PROMPT="@doc/todos.md  永不退出执行"
SESSION_ID='e4759c89-bad8-4795-8edc-47569a4dcf3a'

# 优雅退出清理函数
cleanup() {
    echo ""
    echo "[$(date)] 正在停止监控脚本..."
    # 停止 tail 进程
    if [ -n "$TAIL_PID" ] && kill -0 "$TAIL_PID" 2>/dev/null; then
        kill "$TAIL_PID" 2>/dev/null
        wait "$TAIL_PID" 2>/dev/null
        echo "[$(date)] 日志追踪(tail)已停止。"
    fi
    # 停止后台的 Claude 进程
    CLAUDE_PID=$(cat "$PID_FILE" 2>/dev/null)
    if [ -n "$CLAUDE_PID" ] && kill -0 "$CLAUDE_PID" 2>/dev/null; then
        kill "$CLAUDE_PID" 2>/dev/null
        wait "$CLAUDE_PID" 2>/dev/null
        echo "[$(date)] Claude 进程(PID: $CLAUDE_PID)已终止。"
    fi
    echo "[$(date)] 清理完成，退出脚本。"
    exit 0
}

# 捕获 Ctrl+C (SIGINT) 信号
trap cleanup SIGINT

# 启动 Claude 进程的函数
start_claude() {
    echo "[$(date)] 正在启动 Claude 进程 (YOLO 模式 + stream-json)..."
    
    
    # 加入 --dangerously-skip-permissions 跳过权限确认
    # 加入 --verbose 配合 stream-json 确保正常运行
    # ⚠️ 注意末尾加上了 "$PROMPT" 解决报错问题
    claude --dangerously-skip-permissions --output-format stream-json --verbose --resume "$SESSION_ID" "$PROMPT" > "$LOG_FILE" 2>&1 &
    
    # 记录进程ID
    echo $! > "$PID_FILE"
    echo "[$(date)] Claude 进程已启动，PID: $!"
}

# 首次启动 Claude
start_claude

# 在后台启动 tail -f 实时显示日志，并记录 tail 的 PID
tail -f "$LOG_FILE" &
TAIL_PID=$!

# 主监控循环
while true; do
    # 获取 Claude 进程的 PID
    CLAUDE_PID=$(cat "$PID_FILE" 2>/dev/null)

    # 检查进程是否还活着
    if ! kill -0 "$CLAUDE_PID" 2>/dev/null; then
        echo ""
        echo "[$(date)] 检测到 Claude 进程(PID: $CLAUDE_PID)已退出，准备重启..."
        start_claude
        continue
    fi

    # 检查日志文件最后一次修改时间距离现在是否超过10分钟
    if [ -f "$LOG_FILE" ]; then
        # 获取文件最后一次修改的时间戳（兼容 Linux 和 macOS）
        LAST_MOD=$(stat -c %Y "$LOG_FILE" 2>/dev/null || stat -f %m "$LOG_FILE" 2>/dev/null)
        CURRENT_TIME=$(date +%s)
        TIME_DIFF=$((CURRENT_TIME - LAST_MOD))

        if [ "$TIME_DIFF" -ge "$TIMEOUT_SECONDS" ]; then
            echo ""
            echo "[$(date)] 检测到 Claude 已超过 10 分钟没有输出，准备强制重启..."
            kill "$CLAUDE_PID" 2>/dev/null
            wait "$CLAUDE_PID" 2>/dev/null # 等待进程完全退出
            start_claude
        fi
    fi

    # 每隔 10 秒检查一次，避免过于频繁占用资源
    sleep 10
done
