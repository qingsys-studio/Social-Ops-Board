@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions

where node >nul 2>&1
if errorlevel 1 (
  echo 未找到 Node.js，请先安装 Node.js 18 或更高版本。
  pause
  exit /b 1
)

for /f "tokens=1,2 delims=|" %%a in ('node scripts\manage-version.mjs show') do (
  set "PREV_VERSION=%%a"
  set "NEXT_VERSION=%%b"
)
if not defined PREV_VERSION (
  echo 读取 package.json 版本失败。
  pause
  exit /b 1
)

echo.
echo 上一版本：%PREV_VERSION%
echo 建议的下一个补丁版本：%NEXT_VERSION%
echo.
echo 直接回车：保持当前版本
echo 输入 + 或 bump：升级到 %NEXT_VERSION%
echo 或直接输入目标版本，例如 0.2.0 / v0.2.0
echo.
set "VERSION_INPUT="
set /p VERSION_INPUT=请输入版本：

node scripts\manage-version.mjs apply "%VERSION_INPUT%" > "%TEMP%\sob-version.txt" 2>&1
if errorlevel 1 goto :version_fail
for /f "usebackq tokens=1,2 delims=|" %%a in ("%TEMP%\sob-version.txt") do (
  set "VERSION_RESULT=%%a"
  set "VERSION=%%b"
)
if /I "%VERSION_RESULT%"=="changed" (
  echo 版本已写回 package.json：%VERSION%
) else (
  echo 保持当前版本：%VERSION%
)

if exist node_modules\nul goto :build
echo 未找到 node_modules，开始安装依赖...
call npm install
if errorlevel 1 (
  echo npm install 失败。
  pause
  exit /b 1
)

:build
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
set "ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/"
echo.
echo 开始打包 Windows 便携版...
call npm run build:win
if errorlevel 1 (
  echo.
  echo 打包失败。若提示 dist\win-unpacked\resources\app.asar 被占用，请关闭正在运行的旧安装包后重试。
  pause
  exit /b 1
)

echo.
echo 打包完成。产物：
dir /b "dist\*.exe"
echo.
echo 拷贝本地 data\ 文件夹到 .exe 同级目录即可迁移数据。
pause
exit /b 0

:version_fail
echo.
type "%TEMP%\sob-version.txt"
echo 版本设置失败，已停止打包。
pause
exit /b 1
