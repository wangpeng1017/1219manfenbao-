# 知练集（原名满分宝）

中小学学习资料付费下载：微信小程序（家长端）+ 管理后台。客户：上海学易得教育科技有限公司。
技术栈：Next.js 15 + Prisma 6 + PostgreSQL + Ant Design 5（`web-admin/`），原生小程序（`wechat-miniapp/`）。

与 `D:\0101word2`（新东方项目）相互独立：只参考技术栈，不带入其数据、品牌、域名和部署约束。

## 必读
- `PROJECT_INDEX.md`（项目地图与关键不变量）
- `docs/PRD.md`（功能状态与待确认项）

## 项目家规
- 钻石余额只经 `web-admin/lib/diamond.ts` 变动；资料可见性只用 `lib/materials.ts`
- 章节练习的结构、模版、解析只在 `lib/practice.ts`；格式名称只用 `formatLabel`
- 到账只认微信 `query_order` 查单结果，不信任推送内容
- 改完跑：`npm test`、`npm run typecheck`、`node scripts/smoke.mjs`
- 生产环境未建立；发版命令见 `docs/SHIP-PROFILE.md`
