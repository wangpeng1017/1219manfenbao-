# 项目地图

> 不做严格同步，大版本手动刷新；过期时以真实代码为准。

## 主链路

```mermaid
graph LR
  A[游客选学校浏览] --> B[手机号注册 +20钻]
  B --> C[兑换资料 扣钻]
  C --> D[下载/打开]
  C -->|钻不足| E[虚拟支付买钻]
  C -->|首次下载| F[邀请人 +20钻]
```

## 关键不变量
1. 账户余额 = 未过期批次 `remaining` 之和；先扣最早过期的赠送钻，购买钻永久
2. 同一用户对同一资料只扣一次（`redemptions` 唯一索引 + 用户行锁）
3. 一个订单只到账一次（`PENDING → PAID` 条件更新）
4. 用户只能兑换本校已上架资料；已兑换的下架后仍可下载

## 功能域

| 功能 | 小程序页面 | API（`web-admin/app/api`） | 逻辑（`web-admin/lib`） | 后台页面 |
|---|---|---|---|---|
| 注册登录 | register | mp/auth, mp/me | register, profile, wechat | records/users |
| 搜索浏览 | home, materials | mp/meta, mp/materials, mp/leads | materials, catalog | categories, records/leads |
| 兑换下载 | cart, queue, downloads | mp/cart, mp/redeem, mp/files | redeem, storage | materials, 首页统计 |
| 章节练习 | practice | mp/materials/[id]/practice, admin/materials/template | practice, practice-sample | materials（下载模版、导入） |
| 钻石订单 | diamonds | mp/diamonds, mp/orders, wx/push | diamond, orders, wechat | packages, records/orders, records/txns |
| 邀请 | invite | mp/auth/register | invite, settings | records/invites, settings |
| 账号权限 | — | admin/login, admin/dict | auth, admin-dict | admins |
