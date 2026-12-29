const PLATFORM_STAGES = ['待启动', '养号期', '正常运营'];
const ISSUE_STATUSES = ['待处理', '处理中', '已解决', '搁置'];
const TAB_KEY = 'sob-active-platform';
const PANE_KEY = 'sob-active-pane';

const state = {
  today: '',
  config: null,
  platforms: [],
  drafts: [],
  logs: [],
  issues: [],
  dataDir: '',
  activePlatformId: localStorage.getItem(TAB_KEY) || '',
  pane: localStorage.getItem(PANE_KEY) || 'drafts',
  selectedDraftId: '',
  openIssueId: '',
  openLogId: '',
  showGeneric: false,
};

const els = {
  todayLabel: document.getElementById('todayLabel'),
  platformTabs: document.getElementById('platformTabs'),
  workspace: document.getElementById('workspace'),
  workspaceEmpty: document.getElementById('workspaceEmpty'),
  emptyAddPlatform: document.getElementById('emptyAddPlatform'),
  currentPlatformName: document.getElementById('currentPlatformName'),
  currentAccount: document.getElementById('currentAccount'),
  currentRules: document.getElementById('currentRules'),
  stagePicker: document.getElementById('stagePicker'),
  stageCapsule: document.getElementById('stageCapsule'),
  stageCapsuleDot: document.getElementById('stageCapsuleDot'),
  stageCapsuleLabel: document.getElementById('stageCapsuleLabel'),
  stageMenu: document.getElementById('stageMenu'),
  countComments: document.getElementById('countComments'),
  countPosts: document.getElementById('countPosts'),
  countGroups: document.getElementById('countGroups'),
  openPlatform: document.getElementById('openPlatform'),
  editPlatform: document.getElementById('editPlatform'),
  openStatus: document.getElementById('openStatus'),
  relayForm: document.getElementById('relayForm'),
  relayUrl: document.getElementById('relayUrl'),
  relaySubmit: document.getElementById('relaySubmit'),
  relayStatus: document.getElementById('relayStatus'),
  issueBadge: document.getElementById('issueBadge'),
  draftSearch: document.getElementById('draftSearch'),
  draftFilter: document.getElementById('draftFilter'),
  draftList: document.getElementById('draftList'),
  draftEditor: document.getElementById('draftEditor'),
  newDraft: document.getElementById('newDraft'),
  exportMarkdown: document.getElementById('exportMarkdown'),
  logList: document.getElementById('logList'),
  themeToggle: document.getElementById('themeToggle'),
  openSettings: document.getElementById('openSettings'),
  settingsModal: document.getElementById('settingsModal'),
  cfgApiBase: document.getElementById('cfgApiBase'),
  cfgOpenEndpoint: document.getElementById('cfgOpenEndpoint'),
  testConnection: document.getElementById('testConnection'),
  saveSettings: document.getElementById('saveSettings'),
  settingsStatus: document.getElementById('settingsStatus'),
  editModal: document.getElementById('editModal'),
  editId: document.getElementById('editId'),
  editMode: document.getElementById('editMode'),
  editTitle: document.getElementById('editTitle'),
  editName: document.getElementById('editName'),
  editAccount: document.getElementById('editAccount'),
  editStage: document.getElementById('editStage'),
  editProfileId: document.getElementById('editProfileId'),
  editDefaultUrl: document.getElementById('editDefaultUrl'),
  editRules: document.getElementById('editRules'),
  editNotes: document.getElementById('editNotes'),
  savePlatform: document.getElementById('savePlatform'),
  deletePlatform: document.getElementById('deletePlatform'),
  dataDirPath: document.getElementById('dataDirPath'),
  toastStack: document.getElementById('toastStack'),
  pullProfiles: document.getElementById('pullProfiles'),
  profilePicker: document.getElementById('profilePicker'),
  profilePullStatus: document.getElementById('profilePullStatus'),
  issueList: document.getElementById('issueList'),
  issueSearch: document.getElementById('issueSearch'),
  issueStatusFilter: document.getElementById('issueStatusFilter'),
  issuePriorityFilter: document.getElementById('issuePriorityFilter'),
  showGenericIssues: document.getElementById('showGenericIssues'),
  migrateGeneric: document.getElementById('migrateGeneric'),
  exportIssues: document.getElementById('exportIssues'),
  newIssue: document.getElementById('newIssue'),
  issueModal: document.getElementById('issueModal'),
  issueTitle: document.getElementById('issueTitle'),
  issuePriority: document.getElementById('issuePriority'),
  issueSymptom: document.getElementById('issueSymptom'),
  issuePlan: document.getElementById('issuePlan'),
  issuePlatformHint: document.getElementById('issuePlatformHint'),
  saveIssue: document.getElementById('saveIssue'),
};

function toast(message, kind = 'ok') {
  const node = document.createElement('div');
  node.className = 'toast';
  node.dataset.kind = kind;
  node.textContent = message;
  els.toastStack.append(node);
  setTimeout(() => node.remove(), 2800);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const error = new Error(data.error || `请求失败（${res.status}）`);
    error.detail = data.detail;
    throw error;
  }
  return data;
}

function applyTheme(theme) {
  const resolved = theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme;
  document.documentElement.setAttribute('data-theme-switching', '');
  document.documentElement.setAttribute('data-theme', resolved);
  requestAnimationFrame(() => document.documentElement.removeAttribute('data-theme-switching'));
}

function currentThemePref() {
  return localStorage.getItem('sob-theme') || state.config?.theme || 'system';
}

function stageTone(stage) {
  if (stage === '正常运营') return 'ok';
  if (stage === '养号期') return 'warn';
  return 'idle';
}

function currentPlatform() {
  return state.platforms.find((item) => item.id === state.activePlatformId) || null;
}

function unresolvedFor(platformId, includeGeneric = false) {
  return state.issues.filter((item) => {
    const mine = item.platformId === platformId;
    const generic = includeGeneric && !item.platformId && item.platform === '通用';
    return (mine || generic) && (item.status === '待处理' || item.status === '处理中');
  }).length;
}

function platformDrafts() {
  const platform = currentPlatform();
  if (!platform) return [];
  const q = els.draftSearch.value.trim().toLowerCase();
  const filter = els.draftFilter.value;
  return state.drafts.filter((draft) => {
    if (draft.platformId !== platform.id) return false;
    if (filter !== 'all' && draft.status !== filter) return false;
    const haystack = `${draft.title}\n${draft.body}`.toLowerCase();
    return !q || haystack.includes(q);
  });
}

function selectedDraft() {
  return state.drafts.find((draft) => draft.id === state.selectedDraftId && draft.platformId === state.activePlatformId) || null;
}

function platformIssues() {
  const platform = currentPlatform();
  if (!platform) return [];
  const q = els.issueSearch.value.trim().toLowerCase();
  return state.issues.filter((item) => {
    const mine = item.platformId === platform.id;
    const generic = state.showGeneric && !item.platformId && item.platform === '通用';
    if (!mine && !generic) return false;
    if (els.issueStatusFilter.value !== 'all' && item.status !== els.issueStatusFilter.value) return false;
    if (els.issuePriorityFilter.value !== 'all' && item.priority !== els.issuePriorityFilter.value) return false;
    const haystack = `${item.title}\n${item.symptom}\n${item.plan}`.toLowerCase();
    return !q || haystack.includes(q);
  });
}

function platformLogs() {
  return state.logs.filter((log) => log.platformId === state.activePlatformId);
}

function genericIssues() {
  return state.issues.filter((item) => !item.platformId && item.platform === '通用');
}

function countWords(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function formatTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('zh-CN', { hour12: false });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("'", '&#39;');
}

function summary(text, limit = 72) {
  const value = String(text || '').trim().replace(/\s+/g, ' ');
  if (!value) return '（空）';
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
}

function setActivePlatform(id) {
  state.activePlatformId = id;
  localStorage.setItem(TAB_KEY, id);
  const drafts = platformDrafts();
  if (!drafts.some((draft) => draft.id === state.selectedDraftId)) {
    state.selectedDraftId = drafts[0]?.id || '';
  }
  state.openIssueId = '';
  state.openLogId = '';
  els.relayStatus.hidden = true;
  els.openStatus.textContent = '';
  els.openStatus.dataset.state = '';
  renderAll();
}

function setPane(pane) {
  state.pane = pane;
  localStorage.setItem(PANE_KEY, pane);
  document.querySelectorAll('.pane-tab').forEach((tab) => {
    tab.classList.toggle('is-active', tab.dataset.pane === pane);
  });
  document.getElementById('paneDrafts').hidden = pane !== 'drafts';
  document.getElementById('paneIssues').hidden = pane !== 'issues';
  document.getElementById('paneLogs').hidden = pane !== 'logs';
}

function renderTabs() {
  const buttons = state.platforms.map((platform) => {
    const count = unresolvedFor(platform.id);
    return `
      <button type="button" class="platform-tab ${platform.id === state.activePlatformId ? 'is-active' : ''}" data-platform="${escapeAttr(platform.id)}">
        <span class="dot" data-tone="${stageTone(platform.stage)}"></span>
        <span>${escapeHtml(platform.name)}</span>
        ${count ? `<span class="count-badge" data-hot="true">${count}</span>` : ''}
      </button>
    `;
  }).join('');
  els.platformTabs.innerHTML = `${buttons}<button type="button" class="btn btn-primary" id="addPlatform">+ 新增平台</button>`;
}

function renderHead() {
  const platform = currentPlatform();
  const hasPlatform = Boolean(platform);
  els.workspace.hidden = !hasPlatform;
  els.workspaceEmpty.hidden = hasPlatform;
  if (!platform) return;
  els.currentPlatformName.textContent = platform.name;
  els.currentAccount.textContent = platform.account || '未填写账号';
  els.currentRules.textContent = platform.rules || '尚未填写风控规则';
  els.countComments.textContent = platform.today?.comments || 0;
  els.countPosts.textContent = platform.today?.posts || 0;
  els.countGroups.textContent = platform.today?.groups || 0;
  renderStageCapsule(platform.stage);
  const count = unresolvedFor(platform.id);
  els.issueBadge.textContent = String(count);
  els.issueBadge.hidden = count === 0;
  els.migrateGeneric.hidden = genericIssues().length === 0;
}

function renderDrafts() {
  const drafts = platformDrafts();
  els.exportMarkdown.disabled = !selectedDraft();
  if (!drafts.length) {
    els.draftList.innerHTML = `<div class="empty-inline"><strong>这个平台还没有草稿</strong><p class="muted">新建后即可写标题和正文。</p></div>`;
  } else {
    els.draftList.innerHTML = drafts.map((draft) => `
      <button type="button" class="draft-item ${draft.id === state.selectedDraftId ? 'is-active' : ''}" data-draft="${escapeAttr(draft.id)}">
        <strong>${escapeHtml(draft.title || '无标题')}</strong>
        <span>${escapeHtml(draft.status)} · ${formatTime(draft.updatedAt)}</span>
      </button>
    `).join('');
  }
  renderEditor();
}

function renderEditor() {
  const draft = selectedDraft();
  if (!draft) {
    els.draftEditor.innerHTML = `
      <div class="editor-empty">
        <div>
          <div class="empty-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 19.5 8.2 18l9.4-9.4a1.8 1.8 0 0 0 0-2.5l-.7-.7a1.8 1.8 0 0 0-2.5 0L5 14.8V19.5Z"/></svg>
          </div>
          <strong>选择或新建一篇草稿</strong>
          <p class="muted">字符数和英文词数只作参考，不会拦截长度。</p>
        </div>
      </div>
    `;
    return;
  }
  const chars = [...(draft.body || '')].length;
  const words = countWords(`${draft.title || ''} ${draft.body || ''}`);
  els.draftEditor.innerHTML = `
    <div class="editor-toolbar">
      <input class="editor-title" id="draftTitle" value="${escapeAttr(draft.title)}" placeholder="标题（选填）" />
      <button type="button" class="btn btn-danger" id="deleteDraft">删除</button>
    </div>
    <label class="field">
      <span>正文</span>
      <textarea class="platform-body" id="draftBody" rows="10">${escapeHtml(draft.body)}</textarea>
    </label>
    <div class="editor-meta">
      <div class="stats">${chars} 字符 · ${words} 单词</div>
      <span class="status-chip" data-tone="${draft.status === '已发送' ? 'ok' : 'idle'}">${escapeHtml(draft.status)}</span>
    </div>
    <div class="editor-actions">
      <button type="button" class="btn btn-ghost" id="copyDraft">一键复制</button>
      <div class="checkins">
        <button type="button" class="btn btn-ghost" id="saveDraft">暂存草稿</button>
        <button type="button" class="btn btn-primary" id="markPublished">标记已发送</button>
      </div>
    </div>
  `;
}

function statusTone(status) {
  if (status === '已解决') return 'done';
  if (status === '处理中') return 'doing';
  if (status === '待处理') return 'open';
  return '';
}

function priorityTone(priority) {
  if (priority === '高') return 'high';
  if (priority === '低') return 'low';
  return 'mid';
}

function renderIssues() {
  const issues = platformIssues();
  if (!issues.length) {
    els.issueList.innerHTML = `
      <div class="empty-state">
        <div>
          <strong>当前平台没有匹配的问题</strong>
          <p class="muted">新建一条，把现象、计划和复盘放在一起。</p>
          <button type="button" class="btn btn-primary" id="emptyNewIssue">新建问题</button>
        </div>
      </div>
    `;
    return;
  }
  els.issueList.innerHTML = issues.map((item) => `
    <article class="issue-card ${item.id === state.openIssueId ? 'is-open' : ''}" data-issue="${escapeAttr(item.id)}">
      <button type="button" class="issue-summary" data-toggle-issue="${escapeAttr(item.id)}">
        <div class="issue-meta">
          <span class="pill" data-tone="${statusTone(item.status)}">${escapeHtml(item.status)}</span>
          <span class="pill" data-tone="${priorityTone(item.priority)}">${escapeHtml(item.priority)}优先</span>
          ${item.platform === '通用' ? '<span>历史通用</span>' : ''}
          <span>${formatTime(item.updatedAt)}</span>
        </div>
        <strong>${escapeHtml(item.title)}</strong>
        <p class="issue-plan">${escapeHtml(summary(item.plan, 72))}</p>
      </button>
      <div class="issue-detail">
        <label class="field"><span>问题标题</span><input data-field="title" value="${escapeAttr(item.title)}" /></label>
        <label class="field"><span>优先级</span>
          <select data-field="priority">
            ${['高', '中', '低'].map((name) => `<option ${name === item.priority ? 'selected' : ''}>${name}</option>`).join('')}
          </select>
        </label>
        <label class="field"><span>问题现象与背景</span><textarea data-field="symptom" rows="4">${escapeHtml(item.symptom)}</textarea></label>
        <label class="field"><span>计划解决方案</span><textarea data-field="plan" rows="4">${escapeHtml(item.plan)}</textarea></label>
        <label class="field"><span>实际解决结果 / 复盘</span><textarea data-field="result" rows="3">${escapeHtml(item.result)}</textarea></label>
        <div class="issue-actions">
          <div class="checkins">
            ${ISSUE_STATUSES.map((status) => `<button type="button" class="btn ${status === item.status ? 'btn-primary' : ''}" data-issue-status="${status}">${status === '已解决' ? '标记已解决' : status}</button>`).join('')}
          </div>
          <div class="checkins">
            <button type="button" class="btn btn-ghost" data-save-issue>保存修改</button>
            <button type="button" class="btn btn-danger" data-del-issue>删除</button>
          </div>
        </div>
      </div>
    </article>
  `).join('');
}

function renderLogs() {
  const logs = platformLogs();
  if (!logs.length) {
    els.logList.innerHTML = `
      <li class="empty-state">
        <div>
          <strong>还没有文案日志</strong>
          <p class="muted">只有「暂存草稿」和「标记已发送」会记在这里。</p>
        </div>
      </li>
    `;
    return;
  }
  els.logList.innerHTML = logs.map((log) => `
    <li class="log-card ${log.id === state.openLogId ? 'is-open' : ''}">
      <button type="button" class="log-summary" data-toggle-log="${escapeAttr(log.id)}">
        <div class="issue-meta">
          <time>${formatTime(log.createdAt || log.ts)}</time>
          <span class="status-chip" data-tone="${log.type === 'post_published' ? 'ok' : 'info'}">${log.type === 'post_published' ? '已发送' : '暂存草稿'}</span>
        </div>
        <strong>${escapeHtml(log.title || '无标题')}</strong>
        <p class="issue-plan">${escapeHtml(summary(log.content, 90))}</p>
      </button>
      <div class="log-detail">
        <pre class="log-snapshot">${escapeHtml(log.content || '')}</pre>
        <div class="checkins">
          <button type="button" class="btn btn-ghost" data-copy-log="${escapeAttr(log.id)}">一键复制</button>
          <button type="button" class="btn btn-danger" data-del-log="${escapeAttr(log.id)}">删除</button>
        </div>
      </div>
    </li>
  `).join('');
}

function renderAll() {
  els.todayLabel.textContent = state.today;
  if (els.dataDirPath) els.dataDirPath.textContent = state.dataDir || '未读取到数据目录';
  if (!state.platforms.some((item) => item.id === state.activePlatformId)) {
    state.activePlatformId = state.platforms[0]?.id || '';
  }
  renderTabs();
  renderHead();
  if (currentPlatform()) {
    renderDrafts();
    renderIssues();
    renderLogs();
    setPane(state.pane);
  }
}

function collectEditor() {
  const draft = selectedDraft();
  if (!draft) return null;
  const title = document.getElementById('draftTitle');
  const body = document.getElementById('draftBody');
  if (title) draft.title = title.value;
  if (body) draft.body = body.value;
  return draft;
}

function draftPayload(draft) {
  return { title: draft.title, body: draft.body };
}

function openPlatformModal(platform = null) {
  const creating = !platform;
  els.editMode.value = creating ? 'create' : 'edit';
  els.editId.value = platform?.id || '';
  els.editTitle.textContent = creating ? '新增平台' : `编辑 ${platform.name}`;
  els.editName.value = platform?.name || '';
  els.editAccount.value = platform?.account || '';
  setEditStage(platform?.stage || '待启动');
  els.editProfileId.value = platform?.profileId || '';
  els.editDefaultUrl.value = platform?.defaultUrl || '';
  els.editRules.value = platform?.rules || '';
  els.editNotes.value = platform?.notes || '';
  els.deletePlatform.hidden = creating;
  els.profilePicker.hidden = true;
  els.profilePicker.innerHTML = '';
  els.profilePullStatus.hidden = true;
  els.editModal.showModal();
}

function setEditStage(stage) {
  els.editStage.value = PLATFORM_STAGES.includes(stage) ? stage : '待启动';
}

function renderStageCapsule(stage) {
  const next = PLATFORM_STAGES.includes(stage) ? stage : '待启动';
  els.stageCapsuleLabel.textContent = next;
  els.stageCapsule.dataset.stage = next;
  els.stageCapsuleDot.dataset.tone = stageTone(next);
  els.stageMenu.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.setAttribute('aria-selected', btn.dataset.stage === next ? 'true' : 'false');
  });
}

function stageMenuButtons() {
  return [...els.stageMenu.querySelectorAll('[data-stage]')];
}

function closeStageMenu() {
  els.stageMenu.hidden = true;
  els.stageCapsule.setAttribute('aria-expanded', 'false');
}

function openStageMenu() {
  els.stageMenu.hidden = false;
  els.stageCapsule.setAttribute('aria-expanded', 'true');
  const selected = els.stageMenu.querySelector('[aria-selected="true"]') || stageMenuButtons()[0];
  selected?.focus();
}

function toggleStageMenu() {
  if (els.stageMenu.hidden) openStageMenu();
  else closeStageMenu();
}

function resetModal(dialog) {
  const form = dialog.querySelector('form');
  if (form) {
    form.reset();
    form.querySelectorAll(':invalid').forEach((field) => {
      field.setCustomValidity('');
    });
  }
  dialog.querySelectorAll('.modal-status').forEach((node) => {
    node.hidden = true;
    node.textContent = '';
    node.dataset.state = '';
  });
  if (dialog === els.editModal) {
    els.profilePicker.hidden = true;
    els.profilePicker.innerHTML = '';
    els.profilePullStatus.hidden = true;
    setEditStage('待启动');
  }
  if (dialog === els.issueModal) {
    els.issuePriority.value = '中';
  }
}

function closeModal(dialog) {
  if (dialog?.open) dialog.close();
}

function bindModal(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeModal(dialog);
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeModal(dialog);
  });
  dialog.addEventListener('close', () => resetModal(dialog));
  dialog.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(dialog));
  });
  dialog.querySelector('form')?.addEventListener('submit', (event) => {
    event.preventDefault();
  });
}

function collectIssueCard(card) {
  const payload = {};
  card.querySelectorAll('[data-field]').forEach((field) => {
    payload[field.dataset.field] = field.value;
  });
  return payload;
}

function issuesToMarkdown(issues) {
  const platform = currentPlatform();
  const lines = [`# ${platform?.name || '平台'} 问题与方案`, '', `导出时间：${new Date().toLocaleString('zh-CN')}`, ''];
  for (const item of issues) {
    lines.push(`## ${item.title}`, '', `- 状态：${item.status}`, `- 优先级：${item.priority}`, `- 归属：${item.platform}`, '', '### 现象', '', item.symptom || '（空）', '', '### 计划', '', item.plan || '（空）', '', '### 复盘', '', item.result || '（空）', '');
  }
  return lines.join('\n');
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function bootstrap() {
  const data = await api('/api/bootstrap');
  state.today = data.today;
  state.config = data.config;
  state.platforms = data.platforms;
  state.drafts = data.drafts;
  state.logs = data.logs;
  state.issues = data.issues;
  state.dataDir = data.dataDir || '';
  applyTheme(currentThemePref());
  renderAll();
}

els.platformTabs.addEventListener('click', (event) => {
  if (event.target.closest('#addPlatform')) {
    openPlatformModal();
    return;
  }
  const tab = event.target.closest('[data-platform]');
  if (tab) setActivePlatform(tab.dataset.platform);
});

els.emptyAddPlatform.addEventListener('click', () => openPlatformModal());

els.stageCapsule.addEventListener('click', (event) => {
  event.stopPropagation();
  toggleStageMenu();
});

els.stageCapsule.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    openStageMenu();
  }
});

els.stageMenu.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-stage]');
  const platform = currentPlatform();
  closeStageMenu();
  els.stageCapsule.focus();
  if (!btn || !platform || platform.stage === btn.dataset.stage) return;
  try {
    const data = await api(`/api/platforms/${platform.id}`, {
      method: 'PUT',
      body: JSON.stringify({ stage: btn.dataset.stage }),
    });
    Object.assign(platform, data.platform);
    renderAll();
    toast(`${platform.name} 已改为${data.platform.stage}`);
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.stageMenu.addEventListener('keydown', (event) => {
  const buttons = stageMenuButtons();
  const index = buttons.indexOf(document.activeElement);
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    buttons[(index + 1 + buttons.length) % buttons.length]?.focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    buttons[(index - 1 + buttons.length) % buttons.length]?.focus();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    closeStageMenu();
    els.stageCapsule.focus();
  } else if (event.key === 'Tab') {
    closeStageMenu();
  }
});

document.addEventListener('click', (event) => {
  if (!els.stagePicker.contains(event.target)) closeStageMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !els.stageMenu.hidden) {
    closeStageMenu();
    els.stageCapsule.focus();
  }
});

document.querySelector('.head-counts').addEventListener('click', async (event) => {
  const checkin = event.target.closest('[data-checkin]');
  const platform = currentPlatform();
  if (!checkin || !platform) return;
  try {
    const data = await api(`/api/platforms/${platform.id}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ type: checkin.dataset.checkin }),
    });
    Object.assign(platform, data.platform);
    renderHead();
    toast('已记入今日计数');
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.openPlatform.addEventListener('click', async () => {
  const platform = currentPlatform();
  if (!platform) return;
  if (!platform.profileId) {
    els.openStatus.dataset.state = 'err';
    els.openStatus.textContent = '请先编辑并填写 profileId';
    toast(`请先为 ${platform.name} 填写 profileId`, 'err');
    return;
  }
  els.openStatus.dataset.state = '';
  els.openStatus.textContent = '正在进入平台…';
  try {
    const data = await api('/api/browser/open', {
      method: 'POST',
      body: JSON.stringify({ platformId: platform.id }),
    });
    els.openStatus.dataset.state = 'ok';
    els.openStatus.textContent = data.message;
    toast(data.message);
  } catch (err) {
    els.openStatus.dataset.state = 'err';
    els.openStatus.textContent = err.message;
    toast(err.message, 'err');
  }
});

els.editPlatform.addEventListener('click', () => {
  const platform = currentPlatform();
  if (platform) openPlatformModal(platform);
});

els.savePlatform.addEventListener('click', async () => {
  const payload = {
    name: els.editName.value,
    account: els.editAccount.value,
    stage: els.editStage.value,
    profileId: els.editProfileId.value,
    defaultUrl: els.editDefaultUrl.value,
    rules: els.editRules.value,
    notes: els.editNotes.value,
  };
  try {
    if (els.editMode.value === 'create') {
      const data = await api('/api/platforms', { method: 'POST', body: JSON.stringify(payload) });
      state.platforms = data.platforms;
      state.activePlatformId = data.platform.id;
      localStorage.setItem(TAB_KEY, data.platform.id);
      els.editModal.close();
      renderAll();
      toast(`已新增平台 ${data.platform.name}`);
      return;
    }
    const data = await api(`/api/platforms/${els.editId.value}`, { method: 'PUT', body: JSON.stringify(payload) });
    const index = state.platforms.findIndex((item) => item.id === data.platform.id);
    state.platforms[index] = data.platform;
    els.editModal.close();
    renderAll();
    toast('平台信息已保存');
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.deletePlatform.addEventListener('click', async () => {
  const platform = state.platforms.find((item) => item.id === els.editId.value);
  if (!platform) return;
  if (!confirm(`确定删除平台「${platform.name}」？该平台的草稿和文案日志仍会留在数据文件中。`)) return;
  try {
    const data = await api(`/api/platforms/${platform.id}`, { method: 'DELETE' });
    state.platforms = data.platforms;
    if (state.activePlatformId === platform.id) state.activePlatformId = state.platforms[0]?.id || '';
    els.editModal.close();
    renderAll();
    toast(`已删除平台 ${platform.name}`);
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.relayForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const platform = currentPlatform();
  if (!platform) return;
  els.relaySubmit.disabled = true;
  els.relayStatus.hidden = false;
  els.relayStatus.dataset.state = '';
  els.relayStatus.textContent = '正在清洗并推送…';
  try {
    const data = await api('/api/browser/open-url', {
      method: 'POST',
      body: JSON.stringify({ platformId: platform.id, url: els.relayUrl.value }),
    });
    els.relayStatus.dataset.state = 'ok';
    els.relayStatus.textContent = `${data.message}：${data.cleanUrl}`;
    toast(data.message);
  } catch (err) {
    els.relayStatus.dataset.state = 'err';
    els.relayStatus.textContent = err.message;
    toast(err.message, 'err');
  } finally {
    els.relaySubmit.disabled = false;
  }
});

document.querySelectorAll('.pane-tab').forEach((tab) => {
  tab.addEventListener('click', () => setPane(tab.dataset.pane));
});

els.newDraft.addEventListener('click', async () => {
  const platform = currentPlatform();
  if (!platform) return;
  try {
    const data = await api('/api/drafts', {
      method: 'POST',
      body: JSON.stringify({ platformId: platform.id, title: '' }),
    });
    state.drafts.unshift(data.draft);
    state.selectedDraftId = data.draft.id;
    setPane('drafts');
    renderDrafts();
    toast('已新建草稿');
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.draftList.addEventListener('click', (event) => {
  const item = event.target.closest('[data-draft]');
  if (!item) return;
  collectEditor();
  state.selectedDraftId = item.dataset.draft;
  renderDrafts();
});

els.draftSearch.addEventListener('input', renderDrafts);
els.draftFilter.addEventListener('change', renderDrafts);

els.draftEditor.addEventListener('input', (event) => {
  if (!['draftTitle', 'draftBody'].includes(event.target.id)) return;
  const draft = collectEditor();
  if (!draft) return;
  const stats = els.draftEditor.querySelector('.stats');
  if (stats) stats.textContent = `${[...(draft.body || '')].length} 字符 · ${countWords(`${draft.title || ''} ${draft.body || ''}`)} 单词`;
});

els.draftEditor.addEventListener('click', async (event) => {
  const draft = collectEditor();
  if (!draft) return;
  if (event.target.id === 'saveDraft') {
    try {
      const data = await api(`/api/drafts/${draft.id}/save`, { method: 'POST', body: JSON.stringify(draftPayload(draft)) });
      const index = state.drafts.findIndex((item) => item.id === draft.id);
      state.drafts[index] = data.draft;
      state.logs.unshift(data.log);
      renderDrafts();
      renderLogs();
      toast('草稿已暂存');
    } catch (err) {
      toast(err.message, 'err');
    }
  }
  if (event.target.id === 'markPublished') {
    try {
      const data = await api(`/api/drafts/${draft.id}/publish`, { method: 'POST', body: JSON.stringify(draftPayload(draft)) });
      const index = state.drafts.findIndex((item) => item.id === draft.id);
      state.drafts[index] = data.draft;
      state.platforms = data.platforms;
      state.logs.unshift(data.log);
      renderAll();
      toast('已标记发送并记入文案日志');
    } catch (err) {
      toast(err.message, 'err');
    }
  }
  if (event.target.id === 'copyDraft') {
    const text = draft.title ? `${draft.title}\n\n${draft.body}` : draft.body;
    try {
      await navigator.clipboard.writeText(text || '');
      event.target.textContent = '已复制';
      toast('已复制到剪贴板');
      setTimeout(() => { if (event.target.isConnected) event.target.textContent = '一键复制'; }, 1200);
    } catch {
      toast('复制失败，请手动选择文本', 'err');
    }
  }
  if (event.target.id === 'deleteDraft') {
    if (!confirm('确定删除这篇草稿？')) return;
    try {
      await api(`/api/drafts/${draft.id}`, { method: 'DELETE' });
      state.drafts = state.drafts.filter((item) => item.id !== draft.id);
      state.selectedDraftId = platformDrafts()[0]?.id || '';
      renderDrafts();
      toast('草稿已删除');
    } catch (err) {
      toast(err.message, 'err');
    }
  }
});

els.exportMarkdown.addEventListener('click', async () => {
  const draft = selectedDraft();
  if (!draft) return;
  try {
    const res = await fetch(`/api/drafts/${draft.id}/markdown`);
    if (!res.ok) throw new Error('导出失败');
    downloadText(`${draft.title || 'draft'}.md`, await res.text());
    toast('Markdown 已导出');
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.logList.addEventListener('click', async (event) => {
  const toggle = event.target.closest('[data-toggle-log]');
  if (toggle) {
    state.openLogId = state.openLogId === toggle.dataset.toggleLog ? '' : toggle.dataset.toggleLog;
    renderLogs();
    return;
  }
  const copy = event.target.closest('[data-copy-log]');
  if (copy) {
    const log = state.logs.find((item) => item.id === copy.dataset.copyLog);
    const text = log?.title ? `${log.title}\n\n${log.content || ''}` : (log?.content || '');
    try {
      await navigator.clipboard.writeText(text);
      toast('已复制文案快照');
    } catch {
      toast('复制失败', 'err');
    }
    return;
  }
  const del = event.target.closest('[data-del-log]');
  if (!del) return;
  try {
    await api(`/api/logs/${del.dataset.delLog}`, { method: 'DELETE' });
    state.logs = state.logs.filter((item) => item.id !== del.dataset.delLog);
    renderLogs();
    toast('文案日志已删除');
  } catch (err) {
    toast(err.message, 'err');
  }
});

function openIssueModal() {
  const platform = currentPlatform();
  if (!platform) return;
  els.issueTitle.value = '';
  els.issuePriority.value = '中';
  els.issueSymptom.value = '';
  els.issuePlan.value = '';
  els.issuePlatformHint.textContent = `将归属 ${platform.name}。`;
  els.issueModal.showModal();
}

els.newIssue.addEventListener('click', openIssueModal);

els.saveIssue.addEventListener('click', async () => {
  const platform = currentPlatform();
  if (!platform) return;
  try {
    const data = await api('/api/issues', {
      method: 'POST',
      body: JSON.stringify({
        title: els.issueTitle.value,
        platformId: platform.id,
        priority: els.issuePriority.value,
        symptom: els.issueSymptom.value,
        plan: els.issuePlan.value,
      }),
    });
    state.issues.unshift(data.issue);
    els.issueModal.close();
    state.openIssueId = data.issue.id;
    setPane('issues');
    renderAll();
    toast('问题已记录');
  } catch (err) {
    toast(err.message, 'err');
  }
});

['input', 'change'].forEach((eventName) => {
  [els.issueSearch, els.issueStatusFilter, els.issuePriorityFilter].forEach((el) => {
    el.addEventListener(eventName, renderIssues);
  });
});

els.showGenericIssues.addEventListener('change', () => {
  state.showGeneric = els.showGenericIssues.checked;
  renderIssues();
});

els.migrateGeneric.addEventListener('click', async () => {
  const platform = currentPlatform();
  if (!platform) return;
  if (!confirm(`把全部历史通用记录迁到「${platform.name}」？`)) return;
  try {
    const data = await api('/api/issues/migrate-generic', {
      method: 'POST',
      body: JSON.stringify({ platformId: platform.id }),
    });
    state.issues = data.issues;
    renderAll();
    toast(`已迁移 ${data.moved} 条通用记录`);
  } catch (err) {
    toast(err.message, 'err');
  }
});

els.issueList.addEventListener('click', async (event) => {
  if (event.target.id === 'emptyNewIssue') {
    openIssueModal();
    return;
  }
  const toggle = event.target.closest('[data-toggle-issue]');
  if (toggle) {
    state.openIssueId = state.openIssueId === toggle.dataset.toggleIssue ? '' : toggle.dataset.toggleIssue;
    renderIssues();
    return;
  }
  const card = event.target.closest('[data-issue]');
  if (!card) return;
  const issue = state.issues.find((item) => item.id === card.dataset.issue);
  if (!issue) return;
  if (event.target.closest('[data-save-issue]') || event.target.closest('[data-issue-status]')) {
    const status = event.target.closest('[data-issue-status]')?.dataset.issueStatus || issue.status;
    try {
      const data = await api(`/api/issues/${issue.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...issue, ...collectIssueCard(card), status }),
      });
      const index = state.issues.findIndex((item) => item.id === issue.id);
      state.issues[index] = data.issue;
      state.openIssueId = issue.id;
      renderAll();
      toast(status === '已解决' ? '已标记为已解决' : '问题记录已保存');
    } catch (err) {
      toast(err.message, 'err');
    }
    return;
  }
  if (event.target.closest('[data-del-issue]')) {
    if (!confirm(`确定删除问题「${issue.title}」？`)) return;
    try {
      await api(`/api/issues/${issue.id}`, { method: 'DELETE' });
      state.issues = state.issues.filter((item) => item.id !== issue.id);
      renderAll();
      toast('问题已删除');
    } catch (err) {
      toast(err.message, 'err');
    }
  }
});

els.exportIssues.addEventListener('click', () => {
  downloadText('platform-issues.md', issuesToMarkdown(platformIssues()));
  toast('问题记录已导出');
});

els.themeToggle.addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  localStorage.setItem('sob-theme', next);
  applyTheme(next);
});

els.openSettings.addEventListener('click', () => {
  els.cfgApiBase.value = state.config.bitBrowserApiBase;
  els.cfgOpenEndpoint.value = state.config.openEndpoint;
  els.settingsStatus.hidden = true;
  els.settingsModal.showModal();
});

els.saveSettings.addEventListener('click', async () => {
  try {
    const data = await api('/api/config', {
      method: 'PUT',
      body: JSON.stringify({
        bitBrowserApiBase: els.cfgApiBase.value,
        openEndpoint: els.cfgOpenEndpoint.value,
        theme: currentThemePref(),
      }),
    });
    state.config = data.config;
    els.settingsStatus.hidden = false;
    els.settingsStatus.dataset.state = 'ok';
    els.settingsStatus.textContent = '设置已保存';
    toast('设置已保存');
  } catch (err) {
    els.settingsStatus.hidden = false;
    els.settingsStatus.dataset.state = 'err';
    els.settingsStatus.textContent = err.message;
    toast(err.message, 'err');
  }
});

els.testConnection.addEventListener('click', async () => {
  els.settingsStatus.hidden = false;
  els.settingsStatus.dataset.state = '';
  els.settingsStatus.textContent = '正在测试连接…';
  try {
    await api('/api/config', {
      method: 'PUT',
      body: JSON.stringify({
        bitBrowserApiBase: els.cfgApiBase.value,
        openEndpoint: els.cfgOpenEndpoint.value,
      }),
    });
    const data = await api('/api/browser/test', { method: 'POST', body: '{}' });
    els.settingsStatus.dataset.state = 'ok';
    els.settingsStatus.textContent = data.message;
    toast(data.message);
  } catch (err) {
    els.settingsStatus.dataset.state = 'err';
    els.settingsStatus.textContent = err.message;
    toast(err.message, 'err');
  }
});

els.pullProfiles.addEventListener('click', async () => {
  els.profilePullStatus.hidden = false;
  els.profilePullStatus.dataset.state = '';
  els.profilePullStatus.textContent = '正在拉取窗口列表…';
  try {
    const data = await api('/api/browser/list');
    if (!data.windows.length) {
      els.profilePicker.hidden = true;
      els.profilePullStatus.textContent = '没有读到窗口。请确认比特浏览器里已有窗口。';
      return;
    }
    els.profilePicker.hidden = false;
    els.profilePicker.innerHTML = `<option value="">选择一个窗口填入 profileId</option>${data.windows.map((item) => {
      const prefix = String(item.id).slice(0, 8);
      const label = `${item.seq === '' || item.seq == null ? '—' : item.seq} - ${item.name || '未命名窗口'} (${prefix})`;
      return `<option value="${escapeAttr(item.id)}">${escapeHtml(label)}</option>`;
    }).join('')}`;
    els.profilePullStatus.dataset.state = 'ok';
    els.profilePullStatus.textContent = `已拉取 ${data.windows.length} 个窗口。`;
  } catch (err) {
    els.profilePicker.hidden = true;
    els.profilePullStatus.dataset.state = 'err';
    els.profilePullStatus.textContent = err.message;
    toast(err.message, 'err');
  }
});

els.profilePicker.addEventListener('change', () => {
  if (els.profilePicker.value) {
    els.editProfileId.value = els.profilePicker.value;
    toast('已填入所选窗口的 profileId');
  }
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (currentThemePref() === 'system') applyTheme('system');
});

[els.settingsModal, els.editModal, els.issueModal].forEach(bindModal);

bootstrap().catch((err) => toast(err.message || '看板加载失败', 'err'));
