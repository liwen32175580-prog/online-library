# 灯下 · 技术方案 v0.1

日期：2026-11-23。

## 本地开发约束

用户明确要求：所有代码仅本地，不执行任何 Git 操作，不提交、不推送、不部署、不上传源码。后续只修改本地文件、运行本地测试与预览。Worker/D1 适配仅为已有本地代码，不启用远程服务。

## 架构选择

当前 v0.2 采用 Three.js 0.187.0 本地依赖与 WebGL 2；DOM 控件仍使用 ES Modules/CSS 变量。新增 `scene/world-model.js`（场景物件）、`scene/avatar.js`（人物）、`scene/campus-scene.js`（镜头与输入协调）、`domain/navigation.js`（无 DOM 的寻路）、`shared/world.js`（世界、碰撞与座位坐标单一来源）。此前 SVG 方案已被替换。

新增 `PUT /api/position` 和 `POST / DELETE /api/queue`。位置更新约 250ms，快照轮询 650ms；其他人物插值显示。服务端验证座位距离和占用，通过队列优先约束分配空位；等候者获得 60 秒保留，不直接改变其人物坐标。新增数据库迁移 `0001_world.sql`，本地按 SQLite user_version 顺序迁移。

以下 v0.1 内容作为初始决策记录，其中“无依赖”“SVG”和“4 秒同步”已由上面的当前实现替代。当前只在本地运行，不执行任何 Git、远程同步或部署。

首版使用原生浏览器 ES Modules、CSS 设计变量和原创 SVG 场景；服务器采用标准 Fetch Request/Response 接口。开发环境使用 Node.js 24 自带 HTTP 与 SQLite，部署适配 Cloudflare Worker + D1。运行与构建无需第三方 npm 依赖。

选择轻量模块而非大型框架，是因为首版只有一个主场景，核心复杂度在座位一致性与阅读状态。约束依赖方向和接口，后期可单独替换展示层或存储，而不提前引入微服务、全局状态框架或通用插件系统。

## 代码分层

```text
site/
  src/
    shared/                房间配置与接口类型，浏览器/服务端共享
    client/
      app.js               页面装配与事件协调
      api/                 请求、超时、错误归一化
      domain/              计时和阅读记录规则，不依赖 DOM
      storage/             本机记录与偏好存取
      components/          座位、计时面板、历史与弹窗
      scene/               原创 SVG 图书馆渲染，只消费房间和座位状态
      audio/               Web Audio 音源与生命周期
    server/
      http/                路由、请求校验、Cookie、响应与安全头
      application/         匿名入馆、选座、离座与在线状态用例
      repositories/        SQLite/D1 的数据访问实现
      adapters/            Node 与 Worker 运行入口
    styles/                tokens、基础规则、布局与组件样式
  public/index.html        页面语义结构
  drizzle/                 本地与 D1 共用的数据库迁移
  tests/                   领域与 HTTP 集成测试
  scripts/                 构建与开发启动
doc/                       产品、架构、设计与验证文档
```

依赖方向：展示层 → 领域/接口客户端；HTTP → 应用服务 → Repository。Repository 不导入 HTTP；计时不导入 DOM；场景不自行请求接口。房间配置为单一来源，不在多个组件复制座位总数。

## 接口契约

响应成功：`{ data: ... }`；失败：`{ error: { code, message } }`。未知接口 404，不支持的方法 405。客户端以 code 判断行为，message 用于显示。

| 接口 | 作用 |
| --- | --- |
| POST /api/session | 创建或恢复匿名入馆会话，设置 HttpOnly Cookie |
| GET /api/state | 获取三个房间的在线人数和座位，以及当前用户状态 |
| POST /api/presence | 更新心跳，过期会话返回 401 |
| PUT /api/seat | `{ roomId, seatId }` 原子选座/换座 |
| DELETE /api/seat | 释放自己的座位，重复调用成功 |
| PUT /api/room | `{ roomId }` 切换房间并释放旧座位 |

昵称由服务器从固定词库生成，不提供公开自由文本。书名只保存本机，不发送服务器。

## 数据与一致性

`visitors` 保存随机会话标识、昵称、房间、可空座位号、最后心跳。`UNIQUE(room_id, seat_id)` 保证单座单人；同一会话只能有一行，保证一人最多一个座位。

选座先回收过期访客，执行受唯一约束保护的条件更新；不能使用“前端先查空位再盲写”。冲突返回 409，保留原座位。公开状态不返回会话标识。

同步每 4 秒请求状态，15 秒心跳，75 秒租约。人数只统计租约内的真实匿名会话，不等同于独立自然人数。同浏览器标签页共享一个身份。

轮询是首版有意识的取舍：访问和部署简单、便于测试，但存在几秒延迟且读请求随在线人数增长。状态陈旧时不显示“同步正常”。后续可将状态客户端替换成 SSE/WebSocket；高并发引入按房间的 Durable Objects，沿用领域接口。

## 阅读计时与记录

领域模块保存累计已用时间与本轮开始时间；UI 根据时间戳计算，不累计 setInterval 次数。暂停冻结已用时间，继续建立新起点。完成结果最多写入一次。页面关闭不自动计为完成。

本机历史包含随机记录 ID、书名、房间、开始/结束时间、实际阅读秒数和是否完成目标。版本化存储键，读取时校验结构；无法存储时给出提示。最多保留 200 条，限制空间。记录为用户自记，不是服务端验证的学习效果。

## 安全与运行边界

- 同源 JSON API；修改请求验证 Origin/Fetch Metadata，拒绝跨站请求。
- Cookie 为 HttpOnly、SameSite=Lax；HTTPS 下设置 Secure。
- 校验房间、座位编号、Content-Type 和请求大小。
- SQL 参数绑定；返回结果裁剪，不输出会话凭据。
- 本地入口使用精确静态文件白名单，不提供目录遍历或项目源码下载。
- CSP 限制同源脚本与连接；书名通过 textContent 渲染。
- 简单请求频率限制；部署公网后仍需边缘限流和负载验证。
- SQLite 存储在被忽略的 `.data/`；不把运行数据或 Cookie 提交仓库。

## 命令

在 `site` 目录执行：

```sh
npm run dev
npm test
npm run build
npm start
```

项目要求 Node >=24；实际测试输出为 Node 24.11.1。`node:sqlite` 在该版本仍有实验性提示，升级运行时需复测。本地开发与多人测试不依赖外部账号。公网部署必须提供服务端数据库，不能仅发布静态页面后声称支持真实多人。

## 代码约定

ES Modules，2 空格缩进，单引号，camelCase 函数/变量，kebab-case 文件名。JSDoc 与共享接口声明记录模块边界；函数优先返回明确结果，接口边界统一抛出带 code/status 的业务错误。

```js
// HTTP 层只负责解析与响应；规则在应用服务中。
const seat = await library.claimSeat(sessionId, { roomId, seatId });
return json({ data: seat });
```

始终：先检查接口输入、运行核心测试、明确真实与本机数据。需要重新讨论范围：引入付费、公开用户内容、跨设备身份与数据。禁止：伪造在线人数、把会话标识暴露给客户端脚本、将密钥写进源码。

## 验证策略

使用 Node 内置 test/assert 测试计时与真实 SQLite 业务规则；HTTP 集成测试验证 Cookie、冲突、越权、跨站拒绝和状态过滤。浏览器测试验证入座—开始—暂停—结束—记录，以及桌面/手机布局和控制台。高并发、真实设备长时间后台、云数据库行为需在对应部署环境补充验证。

## 扩展方式

新增房间：修改 shared 配置和可选场景配色；不改选座业务。替换 SVG 为 3D：保留座位事件与状态输入，只换 scene。接入账号：把匿名会话关联账号，不改座位唯一约束。云记录：新增阅读记录接口及 Repository，保留本机迁移通道。支付：独立权益模块，基础选座不依赖支付模块。

## 官方参考

- [Node.js 24 SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)
- [Cloudflare D1 Prepared Statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/)
- [Cloudflare Durable Objects WebSocket](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
