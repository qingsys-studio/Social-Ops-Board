import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pkgPath = path.join(root, 'package.json');
const lockPath = path.join(root, 'package-lock.json');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, data) {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

function currentVersion() {
  const version = String(readJson(pkgPath).version || '').trim();
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`package.json 里的版本号不是 x.y.z：${version || '空'}`);
  }
  return version;
}

function bumpPatch(version) {
  const [major, minor, patch] = version.split('.').map(Number);
  return `${major}.${minor}.${patch + 1}`;
}

function normalize(input) {
  const raw = String(input || '').trim().replace(/^v/i, '');
  return /^\d+\.\d+\.\d+$/.test(raw) ? raw : '';
}

function patchLockVersion(version) {
  if (!fs.existsSync(lockPath)) return;
  const lines = fs.readFileSync(lockPath, 'utf8').split(/\n/);
  let patchedRoot = false;
  for (let i = 0; i < Math.min(lines.length, 12); i += 1) {
    if (lines[i].includes('"version":')) {
      lines[i] = lines[i].replace(/"version": "[^"]+"/, `"version": "${version}"`);
      patchedRoot = true;
      break;
    }
  }
  const emptyPkg = lines.findIndex((line) => line.trim() === '"": {');
  if (emptyPkg >= 0) {
    for (let i = emptyPkg + 1; i < Math.min(lines.length, emptyPkg + 8); i += 1) {
      if (lines[i].includes('"version":')) {
        lines[i] = lines[i].replace(/"version": "[^"]+"/, `"version": "${version}"`);
        break;
      }
    }
  }
  if (patchedRoot) fs.writeFileSync(lockPath, lines.join('\n'));
}

function writeVersion(version) {
  const pkg = readJson(pkgPath);
  pkg.version = version;
  writeJson(pkgPath, pkg);
  patchLockVersion(version);
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const command = process.argv[2];
const input = process.argv.slice(3).join(' ').trim();

try {
  const current = currentVersion();
  if (command === 'show') {
    console.log(`${current}|${bumpPatch(current)}`);
  } else if (command === 'current') {
    console.log(current);
  } else if (command === 'apply') {
    let next = current;
    if (!input) next = current;
    else if (input === '+' || input.toLowerCase() === 'bump') next = bumpPatch(current);
    else {
      next = normalize(input);
      if (!next) fail('版本号格式无效。请输入 x.y.z，例如 0.2.0 或 v0.2.0。');
    }
    if (process.exitCode) process.exit(process.exitCode);
    if (next !== current) writeVersion(next);
    console.log(`${next === current ? 'kept' : 'changed'}|${next}`);
  } else {
    fail('未知命令。可用：show、current、apply。');
  }
} catch (error) {
  fail(error.message || '读写版本号失败。');
}
