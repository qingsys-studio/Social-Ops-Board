@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions
set "REMOTE=https://github.com/qingsys-studio/Social-Ops-Board.git"
set "DO_TAG=0"

where node >nul 2>&1
if errorlevel 1 (
  echo 未找到 Node.js，请先安装 Node.js 18 或更高版本。
  pause
  exit /b 1
)
where git >nul 2>&1
if errorlevel 1 (
  echo 未找到 Git，请先安装 Git 并加入 PATH。
  pause
  exit /b 1
)

git rev-parse --is-inside-work-tree >nul 2>&1
if not errorlevel 1 goto :has_repo
echo 尚未初始化 Git，正在创建 main 分支仓库...
git init
if errorlevel 1 goto :fail
git branch -M main
if errorlevel 1 goto :fail

:has_repo
git remote get-url origin > "%TEMP%\sob-origin.txt" 2>nul
if errorlevel 1 goto :add_origin
findstr /i /x /c:"%REMOTE%" "%TEMP%\sob-origin.txt" >nul
if errorlevel 1 goto :fix_origin
echo origin 已是 %REMOTE%
goto :branch

:add_origin
echo 未找到 origin，正在添加 %REMOTE%
git remote add origin "%REMOTE%"
if errorlevel 1 goto :fail
goto :branch

:fix_origin
echo 当前 origin 与目标仓库不一致，将更新为 %REMOTE%
type "%TEMP%\sob-origin.txt"
git remote set-url origin "%REMOTE%"
if errorlevel 1 goto :fail

:branch
for /f "delims=" %%b in ('git branch --show-current') do set "BRANCH=%%b"
if /I "%BRANCH%"=="main" goto :version
git show-ref --verify --quiet refs/heads/main
if errorlevel 1 (
  git branch -M main
  if errorlevel 1 goto :fail
  goto :version
)
echo 当前分支是 %BRANCH%，切换到 main。
git checkout main
if errorlevel 1 goto :fail

:version
for /f "tokens=1,2 delims=|" %%a in ('node scripts\manage-version.mjs show') do (
  set "PREV_VERSION=%%a"
  set "NEXT_VERSION=%%b"
)
set "LATEST_TAG="
for /f "delims=" %%t in ('git describe --tags --abbrev^=0 2^>nul') do set "LATEST_TAG=%%t"
echo.
echo package.json 当前版本：%PREV_VERSION%
if defined LATEST_TAG (
  echo 本地最新 Git Tag：%LATEST_TAG%
) else (
  echo 本地最新 Git Tag：暂无
)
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

echo.
echo 当前待提交文件：
git status -s > "%TEMP%\sob-status.txt"
type "%TEMP%\sob-status.txt"
findstr /i /c:"data/" /c:"node_modules/" /c:"dist/" /c:".env" "%TEMP%\sob-status.txt" >nul
if not errorlevel 1 (
  echo.
  echo 安全检查未通过：待提交列表里出现了 data/、node_modules/、dist/ 或 .env。
  echo 已停止，避免把本地隐私或打包产物推送到 GitHub。
  pause
  exit /b 1
)
echo 安全检查通过：列表中没有 data/、node_modules/、dist/ 或 .env。
echo.

set "COMMIT_MSG="
set /p COMMIT_MSG=本次提交说明（直接回车使用默认说明）：
if not defined COMMIT_MSG set "COMMIT_MSG=chore: release v%VERSION%"
echo 将使用提交说明：%COMMIT_MSG%

git add -A
if errorlevel 1 goto :fail
git diff --cached --quiet
if not errorlevel 1 (
  echo 没有需要提交的变更，已跳过 commit。
  goto :after_commit
)
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
  echo 提交失败。请确认已配置 git user.name 和 user.email。
  pause
  exit /b 1
)

:after_commit
git rev-parse HEAD >nul 2>&1
if errorlevel 1 (
  echo 还没有任何提交，无法打标签或推送。
  pause
  exit /b 1
)

set "TAG_ANSWER=Y"
set /p TAG_ANSWER=是否顺手打版本标签 v%VERSION%？输入 N 跳过，直接回车为 Y：
if /I "%TAG_ANSWER%"=="N" (
  echo 已跳过打标签。
  goto :push
)
git rev-parse "refs/tags/v%VERSION%" >nul 2>&1
if not errorlevel 1 (
  echo 标签 v%VERSION% 已存在，跳过以免覆盖。
  goto :push
)
git tag "v%VERSION%"
if errorlevel 1 goto :fail
set "DO_TAG=1"
echo 已创建标签 v%VERSION%

:push
echo.
echo 正在推送到 origin main ...
git push -u origin main
if errorlevel 1 goto :fail
if "%DO_TAG%"=="1" (
  git push origin "v%VERSION%"
  if errorlevel 1 goto :fail
  echo 已推送标签 v%VERSION%
)
echo.
echo 推送完成。
pause
exit /b 0

:version_fail
echo.
type "%TEMP%\sob-version.txt"
echo 版本设置失败，已停止提交。
pause
exit /b 1

:fail
echo.
echo 操作失败，请查看上方 Git 输出。
pause
exit /b 1
