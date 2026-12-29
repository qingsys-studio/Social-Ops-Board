import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const artifact = `QingSys-Social-Ops-Board-${pkg.version}-portable.exe`;
const distDir = path.join(root, 'dist');
const tempOut = path.join(os.tmpdir(), 'sob-dist');

function runBuilder(outputDir) {
  const result = spawnSync(
    process.execPath,
    [
      path.join(root, 'node_modules', 'electron-builder', 'cli.js'),
      '--win',
      'portable',
      `--config.directories.output=${outputDir}`,
    ],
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

if (!runBuilder(tempOut)) process.exit(1);

const source = path.join(tempOut, artifact);
if (!fs.existsSync(source)) {
  console.error(`没有找到打包产物：${source}`);
  process.exit(1);
}

fs.mkdirSync(distDir, { recursive: true });
const target = path.join(distDir, artifact);
fs.copyFileSync(source, target);
console.log(target);
