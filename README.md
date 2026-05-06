# Chat App 微信小程序

## 功能模块

| 模块 | 页面 | 功能 |
|------|------|------|
| 登录注册 | auth/login, auth/register | 账号注册、登录、token 持久化 |
| 聊天列表 | chat/index | 好友+群组会话列表、好友申请提醒 |
| 聊天详情 | chat/detail | 私聊/群聊实时消息（WebSocket STOMP）、图片/视频消息、长按收藏/复制 |
| 通讯录 | contacts/index | 好友列表、群组列表、申请处理、修改备注、删除好友 |
| 搜索好友 | contacts/search | 按账号/手机搜索，发起好友申请 |
| 购物首页 | shop/index | 商品搜索、分类筛选、我发布的商品、上下架 |
| 商品详情 | shop/detail | 图片轮播、加购物车、立即购买、收藏 |
| 购物车 | shop/cart | 购物车列表、删除、跳转购买 |
| 下单 | shop/order | 填地址、确认订单、提交 |
| 发布商品 | shop/publish | 填写信息、上传图片、发布（待审核）|
| 订单管理 | shop/order(列表模式) | 买家/卖家视角、付款/发货/收货/取消 |
| 论坛列表 | forum/index | 帖子/视频帖分类浏览、分页加载 |
| 帖子详情 | forum/detail | 正文/视频/图片预览、评论、收藏、删除 |
| 发帖 | forum/publish | 图文帖/视频帖发布、图片/视频上传 |
| 我的 | mine/index | 个人信息、订单入口、收藏夹、退出 |
| 个人资料 | mine/profile | 修改头像/昵称/手机/邮箱、修改密码 |
| 收藏夹 | mine/favorites | 消息/商品/帖子三类收藏，支持删除 |

## 快速开始

1. 用微信开发者工具打开本目录
2. 在 `app.js` 的 `baseUrl` 改为你的后端服务器地址
3. 在 `project.config.json` 填入你的 AppID
4. 开发阶段在工具设置里勾选「不校验合法域名」
5. 运行即可

## WebSocket 说明

使用原生 STOMP over WebSocket，`utils/ws.js` 封装了：
- 自动重连（3秒）
- 心跳保活（10秒）
- 订阅管理（subscribe/unsubscribe）
- 群聊广播 `/topic/group/{id}`
- 私聊点对点 `/user/queue/private`

连接时在 STOMP CONNECT frame 的 header 里带 `Authorization: <token>`。
