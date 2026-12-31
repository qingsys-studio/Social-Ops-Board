# 海外社媒运营总控看板（Social Ops Board）

本地运行的社媒运营看板：以平台为顶级页签管理账号状态、草稿、问题和文案日志，并通过比特浏览器 Local API 唤起隔离窗口。可在浏览器中使用，也可作为 Windows 桌面应用运行。

## 网页模式

```bash
npm install
npm start
```

浏览器打开：http://127.0.0.1:3888

服务只绑定本机回环地址。首次启动会自动生成 `data/` 下的默认 JSON。

## 桌面模式

```bash
npm install
npm run desktop
```

会打开独立窗口「QingSys 社媒运营看板」，不依赖系统浏览器。开发模式下继续使用项目根目录的 `data/`。窗口、任务栏和便携版 exe 使用 `build/icon.ico`。

## 打包 Windows 便携版

```bash
npm run build:win
```

也可以在项目根目录双击 `打包.bat`。脚本会读取当前版本，允许保持、补丁升级或手动输入 `x.y.z`，然后执行 `npm run build:win`。

产物在 `dist/`，文件名带版本号，例如 `QingSys-Social-Ops-Board-1.2.0-portable.exe`。打包脚本先在临时目录生成，再把 exe 复制回 `dist/`，避免 `dist/win-unpacked` 被占用时中断。`data/` 不会打进安装包。便携版运行时，把本地 `data/` 文件夹拷到 `.exe` 同级目录即可迁移数据；若没有便携目录环境变量，则回退到系统用户数据目录。

双击 `GitHub提交.bat` 可按同一套版本规则写回 `package.json`，再提交并推送到 `https://github.com/qingsys-studio/Social-Ops-Board.git`。`data/`、`node_modules/` 和 `dist/` 已在 `.gitignore` 中排除。

本次在本机执行时，Electron 本体可以从 GitHub 下载成功，但 `electron-builder` 拉取 NSIS 便携打包工具时访问 GitHub 超时。若再次遇到同类问题，先设置镜像再重试：

```powershell
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
npm install
npm run build:win
```

## 使用前

1. 打开比特浏览器，并确认 Local API 已开启（当前常用地址为 `http://127.0.0.1:54346`）。
2. 在看板右上角「设置」中测试连接，并核对该处显示的数据目录。
3. 在对应平台页签点「编辑平台」，填写窗口的 `profileId`，也可点「从比特浏览器拉取」后从下拉列表选择。
4. 之后即可「进入平台」，或把普通浏览器里复制的帖子 URL 经安全传链桥推送到隔离窗口。
5. 顶部按平台切换。每个平台里包含状态与打卡、安全传链、草稿、问题和文案日志。
6. 文案日志只记录「暂存草稿」和「标记已发送」。唤起窗口、传链、打卡和改状态不会写入日志。

前端页面不会渲染外部网站链接，避免误开系统默认浏览器导致指纹或 IP 串号。桌面窗口也会拦截跳转到本机看板以外的地址。
