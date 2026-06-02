#!/bin/bash
# 行业拥挤度面板 - 数据更新+构建+部署 一键脚本
# 用法: bash scripts/build_and_deploy.sh

set -e  # 遇到错误立即退出

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LOG_FILE="$PROJECT_DIR/scripts/update.log"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "========== 开始更新 =========="

# 1. 更新数据
cd "$PROJECT_DIR"
log "Step 1: 获取Tushare数据..."
python3 scripts/update_data.py >> "$LOG_FILE" 2>&1
if [ $? -ne 0 ]; then
    log "数据更新失败!"
    exit 1
fi

# 2. 构建
cd "$PROJECT_DIR"
log "Step 2: 构建前端..."
npm run build >> "$LOG_FILE" 2>&1
if [ $? -ne 0 ]; then
    log "构建失败!"
    exit 1
fi

# 3. 部署（假设部署命令可用，根据实际情况修改）
# 如果是static部署到服务器，用scp/rsync
# 如果是云托管，用对应CLI
log "Step 3: 部署..."

# 方案A: 部署到本地nginx目录（修改为你的实际路径）
# sudo cp -r dist/* /var/www/html/crowding/

# 方案B: 用rsync部署到远程服务器（修改为你的服务器信息）
# rsync -avz --delete dist/ user@server:/var/www/html/crowding/

# 方案C: 当前环境直接部署
echo "构建产物在 $PROJECT_DIR/dist/ 目录"
echo "请根据你的部署方式手动部署，或配置下方命令"

log "更新完成!"
log "================================"
