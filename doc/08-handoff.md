# 灯下 · 跨电脑开发交接

交接快照日期为 2026-11-23。本文概括当前可运行版本。详细体验以 [沉浸式 3D 方案](./06-immersive-3d.md) 为准，运行环境和代码入口也可在项目根目录的 [README](../README.md) 查到。

## 在新电脑恢复

1. 用本地方式把迁移 ZIP 拷到新电脑，解压后在 Codex 打开 `online-library` 文件夹。这个目录包含 `doc`、`site` 和 `dev`。新电脑需要 Node.js 24 或更新版本和一个支持 WebGL 2 的浏览器。迁移包含 Three.js 0.187.0，解压完整后即可使用已有依赖。
2. 在新项目对话里发送下面这一句。

> 请先读 `doc/08-handoff.md`，按交接文档恢复并验证「灯下」当前版本，启动本地预览，保持仅本地开发，然后接着处理我给出的下一项需求。

恢复时从项目根目录运行 `cd site`，接着执行 `npm test`、`npm run build` 和 `npm start`。macOS 也可以在终端运行 `./dev/script/start.sh` 启动。打开 [本地预览](http://localhost:4173/)。当默认端口已被其他程序占用，可在 macOS 终端用 `PORT=4190 ./dev/script/start.sh` 指定端口。构建会生成 `site/dist`，首次启动会建立本机 SQLite 数据库。

## 产品背景与用户要求

用户从韩国 Sansa 的低门槛、无聊天、安静共处获得启发，希望做一座可以走进去的线上图书馆。核心体验是从户外走进馆内，看见其他读者，找一个空位坐下来。读者自备书籍，网站提供空间、阅读计时和环境声。[原始调研与市场假设](./01-research.md)

- 代码和操作限本地。按用户要求保持源码在本机，禁止 Git 操作、提交、推送、远程部署或对外同步源码。参考继续使用已有调研和用户提供的资料，勿打开 Sansa 原站。
- 保持分层。场景、寻路、业务状态、接口和存储各有独立入口。修改优先沿用现有模块，并复测受影响的操作流程。
- 打开或刷新时，角色在校园入口静止站立。用户点击空地之后才走动，到达就停。桌面支持 WASD、鼠标拖动和滚轮，手机支持点地、滑动环顾和双指缩放。

## 当前已完成的功能

| 模块 | 可体验的行为 |
| --- | --- |
| 校园和书房 | 石径、庭院和观雨亭通往雨窗阅览室。穿过后门和长廊进入听松阁。一楼松风堂有深木长案和中式格扇窗，右侧木梯可上二楼藏卷楼；一楼松风堂西墙门洞外的封闭楼梯间下行至地下玄金秘阁（西翼，暗木鎏金、玉大理石与绒椅，12 座）。点击楼梯口即一次跨层。旧入口 `?room=forest` 接入林间书房的匿名状态，共用入口阅览室的几何布局。 |
| 行走与镜头 | 点击可见地面寻路，避开墙、家具和已同步的其他角色。镜头跟随并回避遮挡。楼面和楼梯支持点选。刷新回校门并释放旧座位。 |
| 选座与多人状态 | 每馆 12 座。点空椅先走近，再点椅子、按 E 或用场景提示入座。可看到座位占用。满座按先后等候，轮到后保留 60 秒。场馆栏在门口预告即将进入的场馆，并展示人数、余位、等候与绿黄红状态灯。 |
| 角色与阅读 | 默认卡通读者、青衣诗客、绛衣墨客可切换，人数按所选形象统计。坐姿有屈膝和前倾。未入座时可以先填书名并去找座位，坐下后保留书名。起身会自动收起阅读面板，二楼可以继续点地走动。计时支持暂停、续读、结束和本机阅读足迹。 |
| 声音与天气 | 雨声、林风、壁炉实录随应用附带。细雨、檐滴、阵雨交替并交叉淡化，关闭时禁用音量条，重开恢复音量。脚步声为 WebAudio 合成（石/木/草三种音色），默认开启、可独立开关，静音按钮管全部声音。天气默认关闭，开启后按访问 IP 估算天气，结果在浏览器缓存六小时。真实查询依赖外部服务可用性。 |
| 本地脚本 | `dev/script` 已有 `build.sh`、`start.sh`、`stop.sh`、`restart.sh`。四个脚本支持英文文件名，默认端口为 4173。 |

## 主要代码入口

| 任务 | 入口 |
| --- | --- |
| 页面流程、提示、面板和场馆统计 | `site/src/client/app.js`、`site/public/index.html`、`site/src/styles/immersive.css` |
| 地图、家具、座位编号和楼梯高度 | `site/src/shared/world.js`、`site/src/client/scene/world-model.js`、`site/src/client/scene/scholar-study.js`、`site/src/client/scene/courtyard.js` |
| 人物、移动、点击、镜头 | `site/src/client/scene/avatar.js`、`site/src/client/scene/campus-scene.js`、`site/src/client/scene/camera-clearance.js`、`site/src/client/domain/navigation.js` |
| 会话、跨馆、占座、排队 | `site/src/client/application/library-store.js`、`site/src/server/application/library-service.js`、`site/src/server/repositories`、`site/drizzle` |
| 声音、天气、阅读足迹 | `site/src/client/audio`、`site/public/audio`、`site/src/client/components/weather.js`、`site/src/server/application/weather.js`、`site/src/client/storage/reading-storage.js` |

前端采用 JavaScript ES Modules 和本地 Three.js。主运行入口是 Node.js 24 的 HTTP 适配，使用 `node:sqlite`。多人状态约每 650 毫秒刷新，断线的访客状态最多保留约 75 秒。Worker/D1 适配保留在源码中，通过本地测试验证。

## 验证基线与现有边界

- 当前自动测试为 22 项，覆盖计时、匿名会话、占座竞争、FIFO、跨馆、二楼路径、本地构建及 Worker/D1 兼容接口。继续开发前可在 `site` 目录复跑 `npm test`。
- 已实测从校园走进听松阁、上二楼、入座、保留书名开始阅读、刷新回校门。二楼 12 号起身后点地可继续行走。木板与底层已拉开高度，两个镜头角度已复查。已检查雨势交替、静音和恢复音量，并以模拟数据验证天气缓存。
- 迁移包保留交接时的项目代码、素材、脚本、测试和现有 Three.js 包。运行日志、构建产物、临时访客数据库、浏览器阅读记录与偏好、Codex 对话历史及 Git 元数据留在原环境。因此新电脑会从新访客和空白阅读足迹开始。
- 产品市场与留存仍是待验证假设。当前是本地原型，公网运行、移动端长时间后台与规模化压测均待验证。收到新的开发需求后，沿用当前基线实施。
