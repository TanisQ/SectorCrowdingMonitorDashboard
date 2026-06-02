#!/bin/bash
# ============================================================
# A股行业拥挤度面板 - 阿里云服务器部署脚本
# 用法: bash scripts/deploy_to_aliyun.sh
# 目标服务器: 121.41.106.156
# 部署路径: /var/www/html/SectorCrowdingMonitorDashboard
# ============================================================

set -e

# ========== 配置 ==========
SERVER_IP="121.41.106.156"
SERVER_USER="root"                    # 修改为实际用户名
DEPLOY_PATH="/var/www/html/SectorCrowdingMonitorDashboard"
NGINX_CONF="/etc/nginx/conf.d/crowding.conf"
LOCAL_DIST="./dist"
# ==========================

echo "========================================"
echo "  行业拥挤度面板 - 阿里云部署"
echo "========================================"
echo ""

# 1. 确保dist目录存在
if [ ! -d "$LOCAL_DIST" ]; then
    echo "错误: dist目录不存在，请先运行 npm run build"
    exit 1
fi

# 2. 确保SSH可以免密登录（提示用户）
echo "Step 1: 检查SSH连接..."
if ! ssh -o ConnectTimeout=5 -o BatchMode=yes "$SERVER_USER@$SERVER_IP" "echo ok" 2>/dev/null; then
    echo ""
    echo "提示: 需要先配置SSH免密登录"
    echo "运行: ssh-copy-id $SERVER_USER@$SERVER_IP"
    echo "或手动输入密码继续..."
    echo ""
fi

# 3. 创建远程目录
echo "Step 2: 创建部署目录..."
ssh "$SERVER_USER@$SERVER_IP" "mkdir -p $DEPLOY_PATH"

# 4. 上传文件
echo "Step 3: 上传构建产物..."
rsync -avz --delete --progress "$LOCAL_DIST/" "$SERVER_USER@$SERVER_IP:$DEPLOY_PATH/"

# 5. 配置nginx
echo "Step 4: 配置nginx..."
ssh "$SERVER_USER@$SERVER_IP" "cat > $NGINX_CONF << 'EOF'
server {
    listen 80;
    server_name _;

    # 行业拥挤度面板
    location /SectorCrowdingMonitorDashboard {
        alias /var/www/html/SectorCrowdingMonitorDashboard;
        index index.html;
        try_files \$uri \$uri/ /SectorCrowdingMonitorDashboard/index.html;

        # 静态资源缓存
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1d;
            add_header Cache-Control "public, immutable";
        }
    }

    # 可选: 根路径重定向
    location = / {
        return 301 /SectorCrowdingMonitorDashboard/;
    }
}
EOF"

# 6. 测试并重载nginx
echo "Step 5: 重载nginx..."
ssh "$SERVER_USER@$SERVER_IP" "nginx -t && systemctl reload nginx"

echo ""
echo "========================================"
echo "  部署成功!"
echo "========================================"
echo ""
echo "访问地址:"
echo "  http://$SERVER_IP/SectorCrowdingMonitorDashboard/"
echo ""
echo "如果需要HTTPS，请配置SSL证书:"
echo "  certbot --nginx -d your-domain.com"
echo ""
