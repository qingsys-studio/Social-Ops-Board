import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const HOST = '127.0.0.1';
const DEFAULT_PORT = 3888;

let DATA_DIR = path.join(__dirname, 'data');
let PORT = DEFAULT_PORT;
let FILES = buildFiles(DATA_DIR);

const PLATFORM_STAGES = ['待启动', '养号期', '正常运营'];
const ISSUE_PRIORITIES = ['高', '中', '低'];
const ISSUE_STATUSES = ['待处理', '处理中', '已解决', '搁置'];

function buildFiles(dataDir) {
  return {
    config: path.join(dataDir, 'config.json'),
    platforms: path.join(dataDir, 'platforms.json'),
    drafts: path.join(dataDir, 'drafts.json'),
    logs: path.join(dataDir, 'logs.json'),
    issues: path.join(dataDir, 'issues.json'),
  };
}

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'utm_id', 'utm_name', 'utm_cid', 'utm_reader', 'utm_viz_id', 'utm_pubreferrer',
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid',
  'ref', 'ref_src', 'ref_url', 'referer', 'referrer',
  's', 't', 'si', 'share_id', 'shareid', 'share_source',
  'igshid', 'mc_cid', 'mc_eid', '_ga', '_gl', 'spm', 'scm',
  'fb_action_ids', 'fb_action_types', 'fb_source', 'action_object_map',
  'mibextid', 'rdid', 'share_url',
]);

const DEFAULT_CONFIG = {
  bitBrowserApiBase: 'http://127.0.0.1:54345',
  openEndpoint: '/browser/open',
  healthEndpoint: '/health',
  theme: 'system',
};

const DEFAULT_PLATFORMS = {
  platforms: [
    {
      id: 'x',
      name: 'X',
      account: '@QingSysAI',
      stage: '正常运营',
      rules: '观点长文/互动，不限280字',
      profileId: '',
      defaultUrl: 'https://x.com/home',
      notes: '',
      today: emptyToday(),
    },
    {
      id: 'facebook',
      name: 'Facebook',
      account: 'Ya Zh',
      stage: '养号期',
      rules: '每日加群≤1，个人号发观点，群内重互动',
      profileId: '',
      defaultUrl: 'https://www.facebook.com/',
      notes: '',
      today: emptyToday(),
    },
    {
      id: 'reddit',
      name: 'Reddit',
      account: 'Muted_Bus3206',
      stage: '养号期',
      rules: '禁止发主帖，每日Rising板块高质量评论2-3条',
      profileId: '',
      defaultUrl: 'https://www.reddit.com/',
      notes: '原阶段：仅评论攒Karma',
      today: emptyToday(),
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      account: '待起号',
      stage: '待启动',
      rules: '独立环境实名起号，主攻B2B决策层',
      profileId: '',
      defaultUrl: 'https://www.linkedin.com/feed/',
      notes: '',
      today: emptyToday(),
    },
    {
      id: 'hackernews',
      name: 'Hacker News',
      account: '待注册',
      stage: '养号期',
      rules: '硬核工程回复，严禁硬广',
      profileId: '',
      defaultUrl: 'https://news.ycombinator.com/',
      notes: '原阶段：低频观察',
      today: emptyToday(),
    },
    {
      id: 'indiehackers',
      name: 'Indie Hackers',
      account: '待注册',
      stage: '正常运营',
      rules: '同步商业思考与迭代复盘',
      profileId: '',
      defaultUrl: 'https://www.indiehackers.com/',
      notes: '原阶段：顺手分发',
      today: emptyToday(),
    },
  ],
};

function emptyToday() {
  return { date: todayStamp(), comments: 0, posts: 0, groups: 0 };
}

function todayStamp() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowIso() {
  return new Date().toISOString();
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function slugifyName(name) {
  const ascii = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || `p${crypto.randomBytes(3).toString('hex')}`;
}

function uniquePlatformId(name, existingIds) {
  const base = slugifyName(name);
  if (!existingIds.has(base)) return base;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    if (!existingIds.has(candidate)) return candidate;
  }
  return uid('plat');
}

function mapLegacyStage(raw) {
  const text = String(raw || '').trim();
  if (!text) return { stage: '待启动', leftover: '' };
  if (PLATFORM_STAGES.includes(text)) return { stage: text, leftover: '' };
  if (text.includes('待启动')) return { stage: '待启动', leftover: text };
  if (/养号|评论|karma|观察/i.test(text)) return { stage: '养号期', leftover: text };
  if (/正常|运营|分发/.test(text)) return { stage: '正常运营', leftover: text };
  return { stage: '待启动', leftover: text };
}

function preserveLegacyStageNote(notes, leftover) {
  const current = String(notes || '');
  if (!leftover) return current;
  const marker = `原阶段：${leftover}`;
  if (current.includes(leftover) || current.includes(marker)) return current;
  return current ? `${current}\n${marker}` : marker;
}

function readBodyText(body, keys, fallback = '') {
  for (const key of keys) {
    if (typeof body?.[key] === 'string') return body[key].trim();
  }
  return fallback;
}

function normalizeStageInput(raw, fallback = '待启动') {
  const text = String(raw || '').trim();
  if (!text) return fallback;
  if (PLATFORM_STAGES.includes(text)) return text;
  return mapLegacyStage(text).stage;
}

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJson(file, fallback) {
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return structuredClone(fallback);
    throw err;
  }
}

let writeChain = Promise.resolve();

async function writeJson(file, data) {
  const run = async () => {
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    try {
      await fs.rename(tmp, file);
    } catch (err) {
      if (err.code !== 'EEXIST' && err.code !== 'EPERM' && err.code !== 'EACCES') throw err;
      await fs.copyFile(tmp, file);
      await fs.unlink(tmp).catch(() => {});
    }
  };
  const next = writeChain.then(run, run);
  writeChain = next.catch(() => {});
  return next;
}

async function ensureDataFiles() {
  await ensureDir();
  const config = await readJson(FILES.config, DEFAULT_CONFIG);
  const platforms = await readJson(FILES.platforms, DEFAULT_PLATFORMS);
  const drafts = await readJson(FILES.drafts, { drafts: [] });
  const logs = await readJson(FILES.logs, { logs: [] });
  const issues = await readJson(FILES.issues, []);

  const mergedConfig = { ...DEFAULT_CONFIG, ...config };
  const mergedPlatforms = normalizePlatforms(platforms);
  const mergedDrafts = await prepareDraftStore(drafts, mergedPlatforms.platforms);
  const mergedLogs = { logs: Array.isArray(logs.logs) ? logs.logs : [] };
  const mergedIssues = normalizeIssues(issues, mergedPlatforms.platforms);

  await writeJson(FILES.config, mergedConfig);
  await writeJson(FILES.platforms, mergedPlatforms);
  await writeJson(FILES.drafts, mergedDrafts);
  await writeJson(FILES.logs, mergedLogs);
  await writeJson(FILES.issues, mergedIssues);
}

function normalizeOnePlatform(current = {}, preset = {}) {
  const mapped = mapLegacyStage(current.stage || preset.stage || '待启动');
  const notes = preserveLegacyStageNote(
    typeof current.notes === 'string' ? current.notes : (typeof current.note === 'string' ? current.note : (preset.notes || '')),
    mapped.leftover,
  );
  let defaultUrl = '';
  if (typeof current.defaultUrl === 'string') defaultUrl = current.defaultUrl.trim();
  else if (typeof preset.defaultUrl === 'string') defaultUrl = preset.defaultUrl;
  return {
    id: String(current.id || preset.id || '').trim(),
    name: String(current.name || preset.name || '未命名平台').trim() || '未命名平台',
    account: typeof current.account === 'string' ? current.account : (preset.account || ''),
    stage: mapped.stage,
    rules: typeof current.rules === 'string' ? current.rules : (typeof current.rule === 'string' ? current.rule : (preset.rules || '')),
    profileId: typeof current.profileId === 'string' ? current.profileId : (preset.profileId || ''),
    defaultUrl,
    notes,
    today: resetTodayIfNeeded(current.today),
  };
}

function normalizePlatforms(data) {
  const incoming = Array.isArray(data?.platforms) ? data.platforms : [];
  const source = incoming;
  const seen = new Set();
  const platforms = [];
  for (const current of source) {
    const id = String(current?.id || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const preset = DEFAULT_PLATFORMS.platforms.find((item) => item.id === id) || {};
    platforms.push(normalizeOnePlatform({ ...current, id }, preset));
  }
  return { platforms };
}

const DRAFT_STATUSES = ['暂存草稿', '已发送'];
const CONTENT_LOG_TYPES = new Set(['draft_saved', 'post_published']);

function isLegacyDraft(draft) {
  return Boolean(draft && draft.platforms && typeof draft.platforms === 'object' && !draft.platformId);
}

function mapLegacyDraftStatus(status, title, body) {
  if (status === '已发布' || status === '已发送') return '已发送';
  if (status === '草稿' || status === '暂存草稿') return '暂存草稿';
  if (String(title || '').trim() || String(body || '').trim()) return '暂存草稿';
  return '';
}

function normalizeFlatDraft(draft = {}) {
  const title = typeof draft.title === 'string' ? draft.title : '';
  const body = typeof draft.body === 'string' ? draft.body : '';
  const mapped = DRAFT_STATUSES.includes(draft.status)
    ? draft.status
    : mapLegacyDraftStatus(draft.status, title, body);
  return {
    id: draft.id || uid('draft'),
    platformId: String(draft.platformId || '').trim(),
    title,
    body,
    status: mapped || '暂存草稿',
    createdAt: draft.createdAt || nowIso(),
    updatedAt: draft.updatedAt || nowIso(),
  };
}

function splitLegacyDraft(draft) {
  const created = [];
  for (const [platformId, item] of Object.entries(draft.platforms || {})) {
    const title = typeof item?.title === 'string' ? item.title : '';
    const body = typeof item?.body === 'string' ? item.body : '';
    const status = mapLegacyDraftStatus(item?.status, title, body);
    if (!status) continue;
    created.push(normalizeFlatDraft({
      id: uid('draft'),
      platformId,
      title: title || (typeof draft.title === 'string' ? draft.title : ''),
      body,
      status,
      createdAt: draft.createdAt,
      updatedAt: draft.updatedAt,
    }));
  }
  return created;
}

async function prepareDraftStore(raw, platforms) {
  const list = Array.isArray(raw?.drafts) ? raw.drafts : [];
  const legacy = list.some(isLegacyDraft);
  if (legacy) {
    const backup = path.join(DATA_DIR, 'drafts.legacy.bak.json');
    try {
      await fs.access(backup);
    } catch {
      await writeJson(backup, raw);
    }
  }
  const drafts = [];
  for (const draft of list) {
    if (isLegacyDraft(draft)) drafts.push(...splitLegacyDraft(draft));
    else drafts.push(normalizeFlatDraft(draft));
  }
  return { drafts: drafts.filter((draft) => platforms.some((item) => item.id === draft.platformId) || draft.platformId) };
}

function createFlatDraft(platformId, title = '') {
  return normalizeFlatDraft({
    id: uid('draft'),
    platformId,
    title,
    body: '',
    status: '暂存草稿',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
}

async function snapshotDraft(id, body, status) {
  const platforms = await loadPlatforms();
  const data = await loadDrafts();
  const index = data.drafts.findIndex((item) => item.id === id);
  if (index < 0) {
    const error = new Error('未找到该草稿。');
    error.status = 404;
    throw error;
  }
  const current = data.drafts[index];
  if (typeof body?.title === 'string') current.title = body.title;
  if (typeof body?.body === 'string') current.body = body.body;
  current.status = status;
  current.updatedAt = nowIso();
  data.drafts[index] = normalizeFlatDraft(current);
  const platform = findPlatform(platforms.platforms, data.drafts[index].platformId);
  if (!platform) {
    const error = new Error('该平台已移除，不能记录文案日志。');
    error.status = 400;
    throw error;
  }
  await writeJson(FILES.drafts, data);
  return { draft: data.drafts[index], platform, platforms };
}

function normalizeIssues(raw, platforms = []) {
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.issues) ? raw.issues : []);
  return list.map((issue) => normalizeIssue(issue, platforms));
}

function bindIssuePlatform(issue, platforms = []) {
  const storedName = typeof issue?.platform === 'string' && issue.platform.trim() ? issue.platform.trim() : '通用';
  let platformId = typeof issue?.platformId === 'string' ? issue.platformId.trim() : '';
  if (!platformId && storedName !== '通用') {
    const match = platforms.find((item) => item.id === storedName || item.name === storedName);
    if (match) platformId = match.id;
  }
  const platform = platforms.find((item) => item.id === platformId);
  return {
    platformId,
    platform: platform?.name || storedName,
  };
}

function normalizeIssue(issue, platforms = []) {
  const title = typeof issue?.title === 'string' ? issue.title.trim() : '';
  const bound = bindIssuePlatform(issue, platforms);
  return {
    id: issue?.id || uid('issue'),
    title: title || '未命名问题',
    platformId: bound.platformId,
    platform: bound.platform,
    priority: ISSUE_PRIORITIES.includes(issue?.priority) ? issue.priority : '中',
    status: ISSUE_STATUSES.includes(issue?.status) ? issue.status : '待处理',
    symptom: typeof issue?.symptom === 'string' ? issue.symptom : '',
    plan: typeof issue?.plan === 'string' ? issue.plan : '',
    result: typeof issue?.result === 'string' ? issue.result : '',
    createdAt: issue?.createdAt || nowIso(),
    updatedAt: issue?.updatedAt || nowIso(),
  };
}

function issueFromBody(body, current = {}, platforms = []) {
  const title = typeof body?.title === 'string' ? body.title.trim() : (current.title || '');
  if (!title) {
    const error = new Error('请填写问题标题。');
    error.status = 400;
    throw error;
  }
  const platformId = typeof body?.platformId === 'string' ? body.platformId : current.platformId;
  return normalizeIssue({
    ...current,
    title,
    platformId,
    platform: body?.platform ?? current.platform,
    priority: body?.priority ?? current.priority,
    status: body?.status ?? current.status,
    symptom: typeof body?.symptom === 'string' ? body.symptom : current.symptom,
    plan: typeof body?.plan === 'string' ? body.plan : current.plan,
    result: typeof body?.result === 'string' ? body.result : current.result,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: nowIso(),
  }, platforms);
}

function resetTodayIfNeeded(today) {
  const stamp = todayStamp();
  if (!today || today.date !== stamp) return emptyToday();
  return {
    date: stamp,
    comments: Number(today.comments) || 0,
    posts: Number(today.posts) || 0,
    groups: Number(today.groups) || 0,
  };
}

async function loadConfig() {
  return { ...DEFAULT_CONFIG, ...(await readJson(FILES.config, DEFAULT_CONFIG)) };
}

async function loadPlatforms() {
  const raw = await readJson(FILES.platforms, DEFAULT_PLATFORMS);
  const data = normalizePlatforms(raw);
  if (JSON.stringify(raw) !== JSON.stringify(data)) {
    await writeJson(FILES.platforms, data);
  }
  return data;
}

async function loadDrafts() {
  const platforms = await loadPlatforms();
  const raw = await readJson(FILES.drafts, { drafts: [] });
  return prepareDraftStore(raw, platforms.platforms);
}

async function loadLogs() {
  const raw = await readJson(FILES.logs, { logs: [] });
  return { logs: Array.isArray(raw.logs) ? raw.logs : [] };
}

async function loadIssues() {
  const platforms = await loadPlatforms();
  return normalizeIssues(await readJson(FILES.issues, []), platforms.platforms);
}

function contentLogs(logs, platformId = '') {
  return logs.filter((item) => CONTENT_LOG_TYPES.has(item.type) && (!platformId || item.platformId === platformId));
}

async function appendContentLog({ type, platform, draft }) {
  if (!CONTENT_LOG_TYPES.has(type)) {
    const error = new Error('日志类型无效。');
    error.status = 400;
    throw error;
  }
  const data = await loadLogs();
  const createdAt = nowIso();
  const log = {
    id: uid('log'),
    ts: createdAt,
    createdAt,
    type,
    platformId: platform.id,
    platformName: platform.name,
    draftId: draft.id,
    title: draft.title || '',
    content: draft.body || '',
    message: type === 'post_published' ? `已发送：${draft.title || '无标题'}` : `暂存草稿：${draft.title || '无标题'}`,
  };
  data.logs.unshift(log);
  if (data.logs.length > 500) data.logs.length = 500;
  await writeJson(FILES.logs, data);
  return log;
}

function findPlatform(platforms, platformId) {
  return platforms.find((p) => p.id === platformId);
}

function joinUrl(base, endpoint) {
  const b = String(base || '').replace(/\/+$/, '');
  const e = String(endpoint || '').startsWith('/') ? endpoint : `/${endpoint || ''}`;
  return `${b}${e}`;
}

function classifyNetworkError(err, apiBase) {
  const code = err?.cause?.code || err?.code || '';
  const msg = String(err?.message || err);
  if (code === 'ECONNREFUSED' || msg.includes('ECONNREFUSED')) {
    return `无法连接指纹浏览器 Local API（${apiBase}）。请确认比特浏览器客户端已启动，且设置中的 API 地址与端口正确。`;
  }
  if (code === 'ENOTFOUND' || msg.includes('ENOTFOUND')) {
    return `无法解析 Local API 地址（${apiBase}）。请检查设置中的 bitBrowserApiBase。`;
  }
  if (code === 'ETIMEDOUT' || msg.includes('timeout') || err?.name === 'AbortError') {
    return `连接指纹浏览器 Local API 超时（${apiBase}）。请确认客户端未卡住，并检查端口。`;
  }
  return `调用指纹浏览器 Local API 失败：${msg}`;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readResponseBody(res) {
  const text = await res.text();
  if (!text) return { text: '', json: null };
  try {
    return { text, json: JSON.parse(text) };
  } catch {
    return { text, json: null };
  }
}

function extractBrowserWindows(payload) {
  const data = payload?.data ?? payload;
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.list)
      ? data.list
      : Array.isArray(data?.rows)
        ? data.rows
        : Array.isArray(payload?.list)
          ? payload.list
          : [];
  return list.map((item) => ({
    id: String(item?.id || item?.browserId || '').trim(),
    name: String(item?.name || item?.userName || '未命名窗口').trim(),
    seq: item?.seq ?? item?.serialNumber ?? '',
    remark: String(item?.remark || '').trim(),
  })).filter((item) => item.id);
}

function extractDebugHttp(payload) {
  const data = payload?.data && typeof payload.data === 'object' ? payload.data : payload;
  const candidates = [
    data?.http,
    data?.debugHttp,
    data?.debuggingAddress,
    data?.debuggerAddress,
    data?.debugPort,
    payload?.http,
    payload?.debugPort,
  ];
  for (const item of candidates) {
    const normalized = normalizeDebugHttp(item);
    if (normalized) return normalized;
  }
  if (data?.ws) {
    const match = String(data.ws).match(/(?:127\.0\.0\.1|localhost):\d+/i);
    if (match) return match[0];
  }
  if (payload?.ws) {
    const match = String(payload.ws).match(/(?:127\.0\.0\.1|localhost):\d+/i);
    if (match) return match[0];
  }
  if (data?.port) return `127.0.0.1:${data.port}`;
  if (payload?.port) return `127.0.0.1:${payload.port}`;
  return '';
}

function describePayloadShape(payload) {
  if (!payload || typeof payload !== 'object') return String(payload);
  const top = Object.keys(payload);
  const dataKeys = payload.data && typeof payload.data === 'object' ? Object.keys(payload.data) : [];
  return `顶层字段: [${top.join(', ')}]; data 字段: [${dataKeys.join(', ')}]`;
}

function stripWww(hostname) {
  return String(hostname || '').replace(/^www\./i, '').toLowerCase();
}

function hostsForDefaultUrl(defaultUrl) {
  const host = stripWww(new URL(defaultUrl).hostname);
  if (host === 'x.com' || host === 'twitter.com') return ['x.com', 'twitter.com'];
  return [host];
}

function tabMatchesHosts(tabUrl, hosts) {
  try {
    const host = stripWww(new URL(tabUrl).hostname);
    return hosts.some((item) => host === item || host.endsWith(`.${item}`));
  } catch {
    return false;
  }
}

function normalizeDefaultUrl(raw) {
  const input = String(raw || '').trim();
  if (!input) return '';
  let candidate = input;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    const error = new Error('默认入口网址格式无效。');
    error.status = 400;
    throw error;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    const error = new Error('默认入口网址只接受 http/https。');
    error.status = 400;
    throw error;
  }
  return parsed.toString();
}

function normalizeDebugHttp(value) {
  if (!value) return '';
  let text = String(value).trim();
  text = text.replace(/^https?:\/\//i, '');
  text = text.replace(/\/.*$/, '');
  if (/^(127\.0\.0\.1|localhost):\d+$/i.test(text)) return text;
  if (/^\d+$/.test(text)) return `127.0.0.1:${text}`;
  return '';
}

async function openBitBrowser(profileId) {
  const config = await loadConfig();
  const apiBase = config.bitBrowserApiBase;
  const url = joinUrl(apiBase, config.openEndpoint || '/browser/open');
  const body = { id: profileId, args: [] };

  let res;
  try {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const message = classifyNetworkError(err, apiBase);
    console.error('[browser/open]', message, err);
    const error = new Error(message);
    error.status = 502;
    error.detail = { apiBase, url, request: body, cause: String(err?.message || err) };
    throw error;
  }

  const parsed = await readResponseBody(res);
  const payload = parsed.json;
  if (!res.ok) {
    const message = `指纹浏览器 Local API 返回 HTTP ${res.status}。请确认 API 已开启、端口正确。`;
    console.error('[browser/open]', message, parsed.text);
    const error = new Error(message);
    error.status = 502;
    error.detail = { apiBase, url, request: body, httpStatus: res.status, raw: payload || parsed.text };
    throw error;
  }

  if (!payload) {
    const message = '指纹浏览器返回了非 JSON 响应，可能端口指向了其他服务。';
    console.error('[browser/open]', message, parsed.text);
    const error = new Error(message);
    error.status = 502;
    error.detail = { apiBase, url, request: body, raw: parsed.text };
    throw error;
  }

  if (payload.success === false) {
    const message = payload.msg || payload.message || '指纹浏览器拒绝打开该窗口。请检查 profileId 是否正确。';
    console.error('[browser/open]', message, payload);
    const error = new Error(message);
    error.status = 502;
    error.detail = { apiBase, url, request: body, raw: payload };
    throw error;
  }

  const debugHttp = extractDebugHttp(payload);
  return { config, apiBase, url, request: body, payload, debugHttp };
}

async function waitForCdp(debugHttp, attempts = 12) {
  let lastError = '';
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetchWithTimeout(`http://${debugHttp}/json/version`, { method: 'GET' }, 2500);
      if (res.ok) return true;
      lastError = `HTTP ${res.status}`;
    } catch (err) {
      lastError = String(err?.message || err);
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  const error = new Error(`隔离窗口已请求打开，但本地调试地址 ${debugHttp} 尚未就绪：${lastError}`);
  error.status = 502;
  error.detail = { debugHttp, lastError };
  throw error;
}

async function listCdpPages(debugHttp) {
  const endpoint = `http://${debugHttp}/json/list`;
  let res;
  try {
    res = await fetchWithTimeout(endpoint, { method: 'GET' }, 8000);
  } catch (err) {
    const message = `无法读取隔离窗口标签页列表：${classifyNetworkError(err, debugHttp)}`;
    console.error('[cdp/json/list]', message, err);
    const error = new Error(message);
    error.status = 502;
    error.detail = { endpoint, cause: String(err?.message || err) };
    throw error;
  }
  const parsed = await readResponseBody(res);
  if (!res.ok || !Array.isArray(parsed.json)) {
    const error = new Error(`CDP /json/list 返回异常（HTTP ${res.status}）。`);
    error.status = 502;
    error.detail = { endpoint, httpStatus: res.status, raw: parsed.json || parsed.text };
    throw error;
  }
  return parsed.json.filter((tab) => tab && tab.type === 'page');
}

async function activateCdpTab(debugHttp, tabId) {
  const endpoint = `http://${debugHttp}/json/activate/${encodeURIComponent(tabId)}`;
  let res;
  try {
    res = await fetchWithTimeout(endpoint, { method: 'GET' }, 8000);
  } catch (err) {
    const message = `切换已有标签页失败：${classifyNetworkError(err, debugHttp)}`;
    console.error('[cdp/json/activate]', message, err);
    const error = new Error(message);
    error.status = 502;
    error.detail = { endpoint, cause: String(err?.message || err) };
    throw error;
  }
  const parsed = await readResponseBody(res);
  if (!res.ok) {
    const error = new Error(`CDP /json/activate 返回 HTTP ${res.status}。`);
    error.status = 502;
    error.detail = { endpoint, httpStatus: res.status, raw: parsed.json || parsed.text };
    throw error;
  }
  return { endpoint, raw: parsed.json || parsed.text };
}

async function openUrlViaCdp(debugHttp, cleanUrl) {
  await waitForCdp(debugHttp);
  const endpoint = `http://${debugHttp}/json/new?${encodeURIComponent(cleanUrl)}`;
  let last = null;

  for (const method of ['PUT', 'GET']) {
    let res;
    try {
      res = await fetchWithTimeout(endpoint, { method }, 10000);
    } catch (err) {
      const message = `CDP 新建标签页失败：无法访问 ${debugHttp}。${classifyNetworkError(err, debugHttp)}`;
      console.error('[cdp/json/new]', message, err);
      const error = new Error(message);
      error.status = 502;
      error.detail = { endpoint, method, cause: String(err?.message || err) };
      throw error;
    }
    const parsed = await readResponseBody(res);
    last = { endpoint, method, httpStatus: res.status, raw: parsed.json || parsed.text };
    if (res.ok) return last;
    if (!(method === 'PUT' && res.status === 405)) break;
  }

  const message = `CDP /json/new 返回 HTTP ${last?.httpStatus}。已尝试 PUT，若返回 405 会再试 GET。`;
  console.error('[cdp/json/new]', message, last);
  const error = new Error(message);
  error.status = 502;
  error.detail = last;
  throw error;
}

async function focusOrOpenDefaultUrl(debugHttp, platform) {
  await waitForCdp(debugHttp);
  const defaultUrl = String(platform.defaultUrl || '').trim();
  const hosts = hostsForDefaultUrl(defaultUrl);
  const pages = await listCdpPages(debugHttp);
  const existing = pages.find((tab) => tabMatchesHosts(tab.url, hosts));
  const taskbarHint = '如果隔离浏览器当前被最小化在系统任务栏，请在任务栏切回该窗口查看。';

  if (existing?.id) {
    const activated = await activateCdpTab(debugHttp, existing.id);
    return {
      action: 'switched',
      message: `已切换到已打开的 ${platform.name} 标签页。${taskbarHint}`,
      tab: { id: existing.id, url: existing.url, title: existing.title },
      cdp: activated,
    };
  }

  const created = await openUrlViaCdp(debugHttp, defaultUrl);
  return {
    action: 'opened',
    message: `已在隔离窗口打开 ${platform.name}。${taskbarHint}`,
    defaultUrl,
    cdp: created,
  };
}

function cleanUrl(raw) {
  const input = String(raw || '').trim();
  if (!input) {
    const error = new Error('请输入要推送的 URL。');
    error.status = 400;
    throw error;
  }

  let candidate = input;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    const error = new Error('URL 格式无效，请粘贴完整帖子地址。');
    error.status = 400;
    throw error;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    const error = new Error('只接受 http/https 链接。');
    error.status = 400;
    throw error;
  }

  const kept = new URLSearchParams();
  for (const [key, value] of parsed.searchParams.entries()) {
    const lower = key.toLowerCase();
    if (lower.startsWith('utm_')) continue;
    if (TRACKING_PARAMS.has(lower)) continue;
    kept.append(key, value);
  }
  parsed.search = kept.toString();
  return parsed.toString();
}

function draftToMarkdown(draft, platformName = '') {
  return [
    `# ${draft.title || '无标题'}`,
    '',
    `平台：${platformName || draft.platformId}`,
    `状态：${draft.status}`,
    `导出时间：${new Date().toLocaleString('zh-CN')}`,
    '',
    draft.body || '（空）',
    '',
  ].join('\n');
}

function sendError(res, err) {
  const status = err.status || 500;
  const payload = {
    ok: false,
    error: err.message || '服务器内部错误',
    detail: err.detail || undefined,
  };
  if (status >= 500) console.error(err);
  res.status(status).json(payload);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR, { index: 'index.html', fallthrough: true }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, host: HOST, port: PORT, today: todayStamp() });
});

app.get('/api/bootstrap', async (_req, res) => {
  try {
    const [config, platforms, logs, issues] = await Promise.all([
      loadConfig(),
      loadPlatforms(),
      loadLogs(),
      loadIssues(),
    ]);
    const drafts = await loadDrafts();
    res.json({
      ok: true,
      today: todayStamp(),
      config,
      platforms: platforms.platforms,
      drafts: drafts.drafts,
      logs: contentLogs(logs.logs).slice(0, 80),
      issues,
      stages: PLATFORM_STAGES,
      dataDir: DATA_DIR,
      host: HOST,
      port: PORT,
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/config', async (_req, res) => {
  try {
    res.json({ ok: true, config: await loadConfig() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/config', async (req, res) => {
  try {
    const current = await loadConfig();
    const next = {
      ...current,
      bitBrowserApiBase: String(req.body?.bitBrowserApiBase || current.bitBrowserApiBase).trim(),
      openEndpoint: String(req.body?.openEndpoint || current.openEndpoint).trim() || '/browser/open',
      healthEndpoint: String(req.body?.healthEndpoint || current.healthEndpoint).trim() || '/health',
      theme: ['light', 'dark', 'system'].includes(req.body?.theme) ? req.body.theme : current.theme,
    };
    if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(next.bitBrowserApiBase.replace(/\/+$/, ''))) {
      const error = new Error('Local API 地址必须是本机 http://127.0.0.1:端口 或 http://localhost:端口。');
      error.status = 400;
      throw error;
    }
    await writeJson(FILES.config, next);
    res.json({ ok: true, config: next });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/browser/test', async (_req, res) => {
  try {
    const config = await loadConfig();
    const apiBase = config.bitBrowserApiBase;
    const healthUrl = joinUrl(apiBase, config.healthEndpoint || '/health');
    let last = null;

    for (const attempt of [
      { method: 'POST', url: healthUrl },
      { method: 'GET', url: healthUrl },
      { method: 'POST', url: joinUrl(apiBase, '/browser/list'), body: { page: 0, pageSize: 1 } },
    ]) {
      try {
        const resFetch = await fetchWithTimeout(attempt.url, {
          method: attempt.method,
          headers: attempt.body ? { 'Content-Type': 'application/json' } : undefined,
          body: attempt.body ? JSON.stringify(attempt.body) : undefined,
        }, 5000);
        const parsed = await readResponseBody(resFetch);
        last = { attempt, httpStatus: resFetch.status, raw: parsed.json || parsed.text };
        if (resFetch.ok) {
          return res.json({
            ok: true,
            message: '已连通指纹浏览器 Local API。',
            apiBase,
            probe: attempt,
            raw: parsed.json || parsed.text,
          });
        }
      } catch (err) {
        last = { attempt, error: classifyNetworkError(err, apiBase), cause: String(err?.message || err) };
      }
    }

    const error = new Error(last?.error || 'Local API 无有效响应。请确认比特浏览器已启动且 API 已开启。');
    error.status = 502;
    error.detail = { apiBase, last };
    throw error;
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/browser/list', async (_req, res) => {
  try {
    const config = await loadConfig();
    const apiBase = config.bitBrowserApiBase;
    const url = joinUrl(apiBase, '/browser/list');
    const request = { page: 0, pageSize: 100 };
    let response;
    try {
      response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
    } catch (err) {
      const message = classifyNetworkError(err, apiBase);
      console.error('[browser/list]', message, err);
      const error = new Error(message);
      error.status = 502;
      error.detail = { apiBase, url, request, cause: String(err?.message || err) };
      throw error;
    }

    const parsed = await readResponseBody(response);
    if (!response.ok) {
      const error = new Error(`拉取窗口列表失败，Local API 返回 HTTP ${response.status}。请确认 API 已开启。`);
      error.status = 502;
      error.detail = { apiBase, url, request, httpStatus: response.status, raw: parsed.json || parsed.text };
      throw error;
    }
    if (!parsed.json) {
      const error = new Error('窗口列表返回了非 JSON 响应，可能端口指向了其他服务。');
      error.status = 502;
      error.detail = { apiBase, url, request, raw: parsed.text };
      throw error;
    }
    if (parsed.json.success === false) {
      const error = new Error(parsed.json.msg || parsed.json.message || '比特浏览器拒绝返回窗口列表。');
      error.status = 502;
      error.detail = { apiBase, url, request, raw: parsed.json };
      throw error;
    }

    const windows = extractBrowserWindows(parsed.json);
    res.json({ ok: true, windows, total: windows.length });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/issues', async (_req, res) => {
  try {
    res.json({ ok: true, issues: await loadIssues() });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/issues/migrate-generic', async (req, res) => {
  try {
    const platformId = String(req.body?.platformId || '').trim();
    const platforms = await loadPlatforms();
    const platform = findPlatform(platforms.platforms, platformId);
    if (!platform) {
      const error = new Error('请选择要迁入的平台。');
      error.status = 400;
      throw error;
    }
    const issues = await loadIssues();
    let moved = 0;
    for (const issue of issues) {
      if (!issue.platformId && issue.platform === '通用') {
        issue.platformId = platform.id;
        issue.platform = platform.name;
        issue.updatedAt = nowIso();
        moved += 1;
      }
    }
    await writeJson(FILES.issues, issues);
    res.json({ ok: true, moved, issues });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/issues', async (req, res) => {
  try {
    const issues = await loadIssues();
    const platforms = await loadPlatforms();
    const platform = findPlatform(platforms.platforms, String(req.body?.platformId || '').trim());
    if (!platform) {
      const error = new Error('请选择当前平台后再新建问题。');
      error.status = 400;
      throw error;
    }
    const issue = issueFromBody(req.body, {
      id: uid('issue'),
      createdAt: nowIso(),
      status: '待处理',
      priority: '中',
      platformId: platform.id,
      platform: platform.name,
    }, platforms.platforms);
    issues.unshift(issue);
    await writeJson(FILES.issues, issues);
    res.json({ ok: true, issue });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/issues/:id', async (req, res) => {
  try {
    const issues = await loadIssues();
    const index = issues.findIndex((item) => item.id === req.params.id);
    if (index < 0) {
      const error = new Error('未找到该问题。');
      error.status = 404;
      throw error;
    }
    const platforms = await loadPlatforms();
    const issue = issueFromBody(req.body, issues[index], platforms.platforms);
    if (issue.platformId && !findPlatform(platforms.platforms, issue.platformId)) {
      const error = new Error('关联平台无效。');
      error.status = 400;
      throw error;
    }
    issues[index] = issue;
    await writeJson(FILES.issues, issues);
    res.json({ ok: true, issue });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/issues/:id', async (req, res) => {
  try {
    const issues = await loadIssues();
    const next = issues.filter((item) => item.id !== req.params.id);
    if (next.length === issues.length) {
      const error = new Error('未找到该问题。');
      error.status = 404;
      throw error;
    }
    await writeJson(FILES.issues, next);
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/platforms', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      const error = new Error('请填写平台名称。');
      error.status = 400;
      throw error;
    }
    const data = await loadPlatforms();
    const existingIds = new Set(data.platforms.map((item) => item.id));
    const requestedId = String(req.body?.id || '').trim();
    const id = requestedId && !existingIds.has(requestedId) ? requestedId : uniquePlatformId(name, existingIds);
    const defaultUrl = typeof req.body?.defaultUrl === 'string' && req.body.defaultUrl.trim()
      ? normalizeDefaultUrl(req.body.defaultUrl)
      : '';
    const platform = normalizeOnePlatform({
      id,
      name,
      account: readBodyText(req.body, ['account']),
      stage: normalizeStageInput(req.body?.stage, '待启动'),
      rules: readBodyText(req.body, ['rules', 'rule']),
      profileId: readBodyText(req.body, ['profileId']),
      defaultUrl,
      notes: readBodyText(req.body, ['notes', 'note']),
      today: emptyToday(),
    });
    data.platforms.push(platform);
    await writeJson(FILES.platforms, data);
    res.json({ ok: true, platform, platforms: data.platforms });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/platforms/:id', async (req, res) => {
  try {
    const data = await loadPlatforms();
    const platform = findPlatform(data.platforms, req.params.id);
    if (!platform) {
      const error = new Error('未找到该平台。');
      error.status = 404;
      throw error;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) platform.name = req.body.name.trim();
    if (typeof req.body?.account === 'string') platform.account = req.body.account.trim();
    if (typeof req.body?.stage === 'string') platform.stage = normalizeStageInput(req.body.stage, platform.stage);
    if (typeof req.body?.rules === 'string' || typeof req.body?.rule === 'string') {
      platform.rules = readBodyText(req.body, ['rules', 'rule'], platform.rules);
    }
    if (typeof req.body?.profileId === 'string') platform.profileId = req.body.profileId.trim();
    if (typeof req.body?.notes === 'string' || typeof req.body?.note === 'string') {
      platform.notes = readBodyText(req.body, ['notes', 'note'], platform.notes);
    }
    if (typeof req.body?.defaultUrl === 'string') {
      platform.defaultUrl = req.body.defaultUrl.trim() ? normalizeDefaultUrl(req.body.defaultUrl) : '';
    }
    await writeJson(FILES.platforms, data);
    res.json({ ok: true, platform });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/platforms/:id', async (req, res) => {
  try {
    const data = await loadPlatforms();
    const platform = findPlatform(data.platforms, req.params.id);
    if (!platform) {
      const error = new Error('未找到该平台。');
      error.status = 404;
      throw error;
    }
    data.platforms = data.platforms.filter((item) => item.id !== platform.id);
    await writeJson(FILES.platforms, data);
    res.json({ ok: true, platforms: data.platforms });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/platforms/:id/checkin', async (req, res) => {
  try {
    const type = req.body?.type;
    const map = { comment: 'comments', post: 'posts', group: 'groups' };
    if (!map[type]) {
      const error = new Error('打卡类型无效。');
      error.status = 400;
      throw error;
    }
    const data = await loadPlatforms();
    const platform = findPlatform(data.platforms, req.params.id);
    if (!platform) {
      const error = new Error('未找到该平台。');
      error.status = 404;
      throw error;
    }
    platform.today = resetTodayIfNeeded(platform.today);
    platform.today[map[type]] += 1;
    await writeJson(FILES.platforms, data);
    res.json({ ok: true, platform });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/browser/open', async (req, res) => {
  try {
    const platformId = String(req.body?.platformId || '').trim();
    const data = await loadPlatforms();
    const platform = findPlatform(data.platforms, platformId);
    if (!platform) {
      const error = new Error('未找到该平台。');
      error.status = 404;
      throw error;
    }
    if (!platform.profileId) {
      const error = new Error(`请先编辑 ${platform.name}，填写对应指纹窗口的 profileId。`);
      error.status = 400;
      throw error;
    }
    const opened = await openBitBrowser(platform.profileId);
    const taskbarHint = '如果隔离浏览器当前被最小化在系统任务栏，请在任务栏切回该窗口查看。';
    let focus = null;
    let message = `${platform.name} 窗口已唤起。${taskbarHint}`;

    if (platform.defaultUrl) {
      if (!opened.debugHttp) {
        const shape = describePayloadShape(opened.payload);
        console.error('[browser/open] 未拿到 CDP 调试地址', shape, opened.payload);
        const error = new Error(`窗口已打开，但返回结果中没有可用的本地调试地址（data.http / data.debugPort / data.ws）。${shape}`);
        error.status = 502;
        error.detail = { raw: opened.payload, shape };
        throw error;
      }
      focus = await focusOrOpenDefaultUrl(opened.debugHttp, platform);
      message = focus.message;
    } else if (!opened.debugHttp) {
      console.error('[browser/open] 未拿到 CDP 调试地址', describePayloadShape(opened.payload), opened.payload);
    }

    res.json({
      ok: true,
      message,
      action: focus?.action || 'opened-window',
      debugHttp: opened.debugHttp,
      defaultUrl: platform.defaultUrl || '',
      raw: opened.payload,
      focus,
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/browser/open-url', async (req, res) => {
  try {
    const platformId = String(req.body?.platformId || '').trim();
    const originalUrl = String(req.body?.url || '').trim();
    const data = await loadPlatforms();
    const platform = findPlatform(data.platforms, platformId);
    if (!platform) {
      const error = new Error('请选择目标平台。');
      error.status = 400;
      throw error;
    }
    if (!platform.profileId) {
      const error = new Error(`请先编辑 ${platform.name}，填写对应指纹窗口的 profileId。`);
      error.status = 400;
      throw error;
    }

    const cleaned = cleanUrl(originalUrl);
    const opened = await openBitBrowser(platform.profileId);
    if (!opened.debugHttp) {
      const error = new Error('窗口已打开，但返回结果中没有可用的本地调试地址（如 data.http）。请核对比特浏览器版本与返回字段。');
      error.status = 502;
      error.detail = { raw: opened.payload };
      throw error;
    }

    const cdp = await openUrlViaCdp(opened.debugHttp, cleaned);
    res.json({
      ok: true,
      message: `已在 ${platform.name} 隔离窗口打开清洗后的链接`,
      originalUrl,
      cleanUrl: cleaned,
      debugHttp: opened.debugHttp,
      openRaw: opened.payload,
      cdp,
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/url/clean', (req, res) => {
  try {
    const originalUrl = String(req.body?.url || '').trim();
    res.json({ ok: true, originalUrl, cleanUrl: cleanUrl(originalUrl) });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/drafts', async (_req, res) => {
  try {
    const data = await loadDrafts();
    res.json({ ok: true, drafts: data.drafts });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/drafts', async (req, res) => {
  try {
    const platforms = await loadPlatforms();
    const platform = findPlatform(platforms.platforms, String(req.body?.platformId || '').trim());
    if (!platform) {
      const error = new Error('请先选择平台再新建草稿。');
      error.status = 400;
      throw error;
    }
    const data = await loadDrafts();
    const draft = createFlatDraft(platform.id, String(req.body?.title || '').trim());
    data.drafts.unshift(draft);
    await writeJson(FILES.drafts, data);
    res.json({ ok: true, draft });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/drafts/:id', async (req, res) => {
  try {
    const data = await loadDrafts();
    const index = data.drafts.findIndex((d) => d.id === req.params.id);
    if (index < 0) {
      const error = new Error('未找到该草稿。');
      error.status = 404;
      throw error;
    }
    const current = data.drafts[index];
    if (typeof req.body?.title === 'string') current.title = req.body.title;
    if (typeof req.body?.body === 'string') current.body = req.body.body;
    if (DRAFT_STATUSES.includes(req.body?.status)) current.status = req.body.status;
    current.updatedAt = nowIso();
    data.drafts[index] = normalizeFlatDraft(current);
    await writeJson(FILES.drafts, data);
    res.json({ ok: true, draft: data.drafts[index] });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/drafts/:id', async (req, res) => {
  try {
    const data = await loadDrafts();
    const next = data.drafts.filter((d) => d.id !== req.params.id);
    if (next.length === data.drafts.length) {
      const error = new Error('未找到该草稿。');
      error.status = 404;
      throw error;
    }
    data.drafts = next;
    await writeJson(FILES.drafts, data);
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/drafts/:id/markdown', async (req, res) => {
  try {
    const data = await loadDrafts();
    const draft = data.drafts.find((d) => d.id === req.params.id);
    if (!draft) {
      const error = new Error('未找到该草稿。');
      error.status = 404;
      throw error;
    }
    const platformData = await loadPlatforms();
    const platform = findPlatform(platformData.platforms, draft.platformId);
    const markdown = draftToMarkdown(draft, platform?.name || draft.platformId);
    const filename = `${draft.title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) || 'draft'}.md`;
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(markdown);
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/drafts/:id/save', async (req, res) => {
  try {
    const saved = await snapshotDraft(req.params.id, req.body, '暂存草稿');
    const log = await appendContentLog({ type: 'draft_saved', platform: saved.platform, draft: saved.draft });
    res.json({ ok: true, draft: saved.draft, log });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/drafts/:id/publish', async (req, res) => {
  try {
    const saved = await snapshotDraft(req.params.id, req.body, '已发送');
    saved.platform.today = resetTodayIfNeeded(saved.platform.today);
    saved.platform.today.posts += 1;
    await writeJson(FILES.platforms, saved.platforms);
    const log = await appendContentLog({ type: 'post_published', platform: saved.platform, draft: saved.draft });
    res.json({ ok: true, draft: saved.draft, log, platforms: saved.platforms.platforms });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/logs', async (req, res) => {
  try {
    const data = await loadLogs();
    const platformId = String(req.query.platformId || '').trim();
    res.json({ ok: true, logs: contentLogs(data.logs, platformId).slice(0, 80) });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/logs/:id', async (req, res) => {
  try {
    const data = await loadLogs();
    const next = data.logs.filter((item) => item.id !== req.params.id);
    if (next.length === data.logs.length) {
      const error = new Error('未找到该日志。');
      error.status = 404;
      throw error;
    }
    data.logs = next;
    await writeJson(FILES.logs, data);
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
});

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ ok: false, error: '接口不存在' });
  }
  next();
});

function listenOnPort(port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, HOST, () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
    server.on('error', reject);
  });
}

async function listenWithFallback(preferredPort, allowPortFallback) {
  if (!allowPortFallback) return listenOnPort(preferredPort);
  const start = Number(preferredPort) || DEFAULT_PORT;
  for (let port = start; port < start + 20; port += 1) {
    try {
      return await listenOnPort(port);
    } catch (err) {
      if (err.code !== 'EADDRINUSE') throw err;
    }
  }
  return listenOnPort(0);
}

export async function startServer(options = {}) {
  DATA_DIR = path.resolve(options.dataDir || path.join(__dirname, 'data'));
  FILES = buildFiles(DATA_DIR);
  const preferredPort = Number(options.port) || DEFAULT_PORT;
  await ensureDataFiles();
  const { server, port } = await listenWithFallback(preferredPort, Boolean(options.allowPortFallback));
  PORT = port;
  console.log(`Social Ops Board 已启动：http://${HOST}:${PORT}`);
  console.log(`数据目录：${DATA_DIR}`);
  console.log('仅监听本机回环地址。请勿改为 0.0.0.0。');
  return {
    host: HOST,
    port: PORT,
    dataDir: DATA_DIR,
    server,
    close: () => new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    }),
  };
}

function isDirectRun() {
  const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
  const self = fileURLToPath(import.meta.url);
  return entry.toLowerCase() === self.toLowerCase();
}

if (isDirectRun()) {
  startServer().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
