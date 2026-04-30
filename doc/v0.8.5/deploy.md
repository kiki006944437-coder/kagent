# K-Agent 生产部署指南 v0.8.5

## 快速部署

```bash
git clone git@gitee.com:lmk73444/stock_agent.git
cd stock_agent
docker compose --profile production up -d
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `DATABASE_URL` | `sqlite:////app/data/app.db` | 数据库连接 |
| `ENCRYPTION_KEY_PATH` | `/app/data/fernet.key` | 加密密钥 |
| `DATA_DIR` | `/app/data` | 数据目录 |
| `MAX_USER_WORKERS` | `3` | 单用户最大Worker数 |

## 首次使用

1. 访问 `http://<server-ip>` → 登录 `admin / admin123`
2. Agent Config → 配置 API 凭证
3. Workers → 创建 Worker
4. Workspace → 开始使用

## 管理

- Admin: Dashboard → 切换 Admin 模式
- 监控: `/admin/monitoring` — 用户/Worker/Token统计
- 配额: `/admin/settings` — 全局Worker上限
- 备份: `/admin/monitoring` → Backup DB 按钮
- 日志: `/admin/monitoring` → Server Logs 按钮

## 健康检查

```bash
curl http://localhost/api/health
# {"code":0,"message":"ok","version":"...","db":"connected","workers_running":1}
```
