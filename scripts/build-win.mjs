import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { rcedit } from 'rcedit';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const artifact = `QingSys-Social-Ops-Board-${pkg.version}-portable.exe`;
const distDir = path.join(root, 'dist');
const tempOut = path.join(os.tmpdir(), 'sob-dist');
const unpackedDir = path.join(tempOut, 'win-unpacked');
const unpackedExe = path.join(unpackedDir, 'QingSys 社媒运营看板.exe');
const iconPath = path.join(root, 'build', 'icon.ico');
const builderCli = path.join(root, 'node_modules', 'electron-builder', 'cli.js');

function runBuilder(args) {
  const result = spawnSync(
    process.execPath,
    [builderCli, ...args, `--config.directories.output=${tempOut}`],
    {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
    },
  );
  return result.status === 0;
}

fs.rmSync(tempOut, { recursive: true, force: true });
console.log('正在生成 Windows 便携版，输出目录：', tempOut);

if (!runBuilder(['--win', '--dir'])) process.exit(1);
if (!fs.existsSync(unpackedExe)) {
  console.error(`没有找到未打包程序：${unpackedExe}`);
  process.exit(1);
}

await rcedit(unpackedExe, { icon: iconPath });

if (!runBuilder(['--win', 'portable', `--prepackaged=${unpackedDir}`])) process.exit(1);

const source = path.join(tempOut, artifact);
if (!fs.existsSync(source)) {
  console.error(`没有找到打包产物：${source}`);
  process.exit(1);
}

const size = fs.statSync(source).size;
if (size < 10 * 1024 * 1024) {
  console.error(`便携版体积异常：${size} 字节`);
  process.exit(1);
}

fs.mkdirSync(distDir, { recursive: true });
const target = path.join(distDir, artifact);
fs.copyFileSync(source, target);
console.log(target);
