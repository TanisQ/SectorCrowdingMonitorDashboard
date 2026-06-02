#!/bin/bash
# ============================================================
# 阿里云服务器端 - 一键配置脚本
# 在服务器上运行: bash setup_server.sh
# ============================================================

set -e

echo "========================================"
echo "  服务器环境配置"
echo "========================================"

# 1. 安装依赖
echo "Step 1: 安装系统依赖..."
if command -v apt-get &> /dev/null; then
    # Debian/Ubuntu
    apt-get update
    apt-get install -y nginx cron python3 python3-pip nodejs npm rsync
elif command -v yum &> /dev/null; then
    # CentOS/RHEL
    yum install -y epel-release
    yum install -y nginx cronie python3 python3-pip nodejs rsync
fi

# 2. 安装Python包
echo "Step 2: 安装Python包..."
pip3 install tushare pandas numpy --quiet

# 3. 安装Node.js 20 (如果版本太旧)
NODE_VERSION=$(node -v 2>/dev/null | cut -d'v' -f2 | cut -d'.' -f1)
if [ -z "$NODE_VERSION" ] || [ "$NODE_VERSION" -lt 18 ]; then
    echo "安装 Node.js 20..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi

# 4. 创建部署目录
echo "Step 3: 创建目录..."
mkdir -p /var/www/html/SectorCrowdingMonitorDashboard
chown -R www-data:www-data /var/www/html/ 2>/dev/null || true

# 5. 配置nginx
echo "Step 4: 配置nginx..."
cat > /etc/nginx/conf.d/crowding.conf << 'EOF'
server {
    listen 80;
    server_name _;

    location /SectorCrowdingMonitorDashboard {
        alias /var/www/html/SectorCrowdingMonitorDashboard;
        index index.html;
        try_files $uri $uri/ =404;
    }

    location = / {
        return 301 /SectorCrowdingMonitorDashboard/;
    }
}
EOF

nginx -t && systemctl restart nginx

# 6. 创建更新脚本目录
mkdir -p /opt/crowding-panel
echo "Step 5: 创建更新脚本..."

cat > /opt/crowding-panel/update.sh << 'SCRIPT'
#!/bin/bash
set -e

PROJECT_DIR="/opt/crowding-panel"
DATA_DIR="/var/www/html/SectorCrowdingMonitorDashboard/data"
TOKEN="${TUSHARE_TOKEN:-a3db774610e6a034fa51634e408db87373bf24e205abf64c7d1f37f0}"
LOG_FILE="/var/log/crowding-update.log"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 开始更新" >> "$LOG_FILE"

# 1. 更新数据
cd "$PROJECT_DIR"
python3 - << 'PYEOF'
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_data import main
try:
    main()
    print("数据更新成功")
except Exception as e:
    print(f"数据更新失败: {e}")
    sys.exit(1)
PYEOF

# 2. 复制JSON到web目录
cp "$PROJECT_DIR/crowding_data.json" "$DATA_DIR/" 2>/dev/null || true

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 更新完成" >> "$LOG_FILE"
SCRIPT

chmod +x /opt/crowding-panel/update.sh

# 7. 创建拉取代码+构建的脚本
cat > /opt/crowding-panel/pull_and_build.sh << 'SCRIPT'
#!/bin/bash
set -e

# 这个脚本在本地开发机上运行，用于推送最新代码到服务器
# 用法: bash pull_and_build.sh

SERVER_IP="121.41.106.156"
SERVER_USER="root"
PROJECT_DIR="/opt/crowding-panel"

echo "推送最新构建到服务器..."

# 假设本地已经构建好了dist目录
rsync -avz --delete ./dist/ "$SERVER_USER@$SERVER_IP:/var/www/html/SectorCrowdingMonitorDashboard/"

echo "推送完成!"
SCRIPT

chmod +x /opt/crowding-panel/pull_and_build.sh

# 8. 配置定时任务
echo "Step 6: 配置定时任务..."
(crontab -l 2>/dev/null | grep -v crowding; echo "# A股行业拥挤度面板 - 收盘后更新(15:30)") | crontab -
(crontab -l 2>/dev/null; echo "30 15 * * 1-5 /opt/crowding-panel/update.sh >> /var/log/crowding-cron.log 2>&1") | crontab -

systemctl enable cron 2>/dev/null || systemctl enable crond 2>/dev/null

echo ""
echo "========================================"
echo "  服务器配置完成!"
echo "========================================"
echo ""
echo "定时任务已设置: 每天 15:30 (周一到周五)"
echo "nginx 已配置: http://121.41.106.156/SectorCrowdingMonitorDashboard/"
echo ""
echo "接下来需要:"
echo "1. 将 update_data.py 复制到 /opt/crowding-panel/"
echo "2. 构建前端: cd project && npm run build"
echo "3. 部署: rsync -avz dist/ root@121.41.106.156:/var/www/html/SectorCrowdingMonitorDashboard/"
echo ""
