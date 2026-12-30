# 发版档案

| 项 | 命令 / 值 |
|---|---|
| 测试 | `cd web-admin && npm test && npm run typecheck && node scripts/smoke.mjs` |
| 构建 | `cd web-admin && npm run build` |
| 测试环境 | TODO |
| 生产发版 | TODO（阿里云 ECS 尚未购买） |

## 首次部署
1. 按 `web-admin/.env.example` 配环境变量；生产环境 `WX_MOCK` 无效
2. `npm ci && npm run db:push && npm run build`，再 `SEED_ADMIN_PASSWORD=... npm run db:seed`
3. `npm run start` 用 PM2 守护（单实例）；Nginx 设 `client_max_body_size 600m;`（批量上传）
4. `STORAGE_DIR` 放在数据盘并定期备份

## 微信后台配置
- request、downloadFile 合法域名：API 域名
- 消息推送：URL `https://域名/api/wx/push`，明文模式、JSON 格式，Token 同 `WX_PUSH_TOKEN`
- 虚拟支付：道具 ID 与价格同后台套餐；`WX_PAY_ENV=1` 先走沙箱
- 用户隐私保护指引：手机号等，与小程序内隐私政策一致
- 小程序代码：`project.config.json` 填 AppID，`config.js` 填域名；免费版 `purchaseEnabled` 保持 false、后端 `PURCHASE_ENABLED` 留空
