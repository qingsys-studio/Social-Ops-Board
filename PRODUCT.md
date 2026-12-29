# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Node.js (ESM) + Express，前端为原生 HTML5 / CSS3 / 模块化 ES6，无打包器。用户在需求中明确指定该栈。

## Users

独立运营者本人，在 Windows 桌面宽屏上配合比特浏览器等指纹浏览器，管理多个海外社媒账号。日常动作是查看各平台阶段与风控规则、打卡今日互动、把普通浏览器里看到的帖子安全送到隔离窗口，以及撰写一文多发草稿。

（推断：需求未另列协作用户；按单人本地使用记录。）

## Product Purpose

提供一个只在本机运行的海外社媒运营总控看板。成功标准是：账号环境不被系统默认浏览器串号；各平台今日动作可记账；草稿可按平台改写并导出；隔离窗口可由 Local API 一键唤起。

## Positioning

看板本身不打开任何外部社媒页面。所有对外打开动作只通过后端调用指纹浏览器 Local API 完成，前端页面不渲染可点击的外部链接。

## Operating Context

- 本机 `npm install && npm start` 后访问 `http://127.0.0.1:3888`
- 数据落在本地 `data/` 目录 JSON 文件，无数据库
- 指纹浏览器 Local API 默认 `http://127.0.0.1:54345`，打开窗口接口默认 `/browser/open`
- 普通浏览器用于带翻译插件浏览；回复与发帖发生在隔离窗口内
- 预置平台与账号口径来自本次需求，并与 QingSys 海外社媒矩阵现状一致：X `@QingSysAI`、Facebook `Ya Zh`、Reddit `Muted_Bus3206`，LinkedIn / Hacker News / Indie Hackers 尚未正式起号

## Capabilities and Constraints

- 服务必须绑定 `127.0.0.1`，禁止监听 `0.0.0.0`
- 前端禁止渲染指向外部网站的可点击 `<a href="http...">` 链接
- 六平台卡片可编辑 `profileId`、账号名、阶段、每日规则和备注
- 今日评论 / 发帖 / 加群打卡按自然日重置并写入日志
- 安全传链：清洗追踪参数后，先打开隔离窗口，再经 CDP `PUT /json/new` 打开清洗后的 URL
- 一文多发草稿覆盖 X、Facebook、Reddit、LinkedIn、Indie Hackers；不设 280 字拦截
- 日志展示最近 30 条，支持补录笔记与删除
- 浅色 / 深色主题可切换
- 未决：各平台真实 `profileId` 需用户在 UI 中自行填写

## Brand Commitments

产品名：海外社媒运营总控看板（Social Ops Board）。界面语言为中文。视觉方向由需求指定为现代极简工具风，参考 Linear，提供浅色与深色主题。

## Evidence on Hand

需求中给出的六平台预置账号、阶段与风控规则。无真实 `profileId`、无运营截图、无外部品牌素材。后续不得编造已接通的浏览器窗口或已发布内容。

## Product Principles

1. 隔离优先：任何外部页面只进入对应指纹窗口。
2. 本地可运行：零数据库、JSON 落盘、一条命令启动。
3. 高密度可扫读：阶段、规则、今日计数和主操作在同一视野内。
4. 失败可排查：浏览器 API 与 CDP 错误保留原始响应。
5. 草稿服务分发：一文多发按平台改写，不在编辑器里做字数拦截。

## Accessibility & Inclusion

桌面键鼠操作为主；控件需可见键盘焦点，正文对比度达到常规可读标准。需求未提出额外无障碍认证要求。
