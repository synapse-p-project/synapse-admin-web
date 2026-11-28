'use strict';

const base = '/api/v1/admin';
const tokenKey = 'ssweekAdminToken';
const $ = (id) => document.getElementById(id);
const state = { token: sessionStorage.getItem(tokenKey), page: 1, size: 10, view: 'logs', log: null };
let logDetailTrigger = null;
let logDetailRequest = 0;
const statusLabels = { success: '성공', failure: '실패', needs_review: '검토 필요' };
const logFields = {
  logId: '로그 ID', createdAt: '발생 시각', eventType: '이벤트', targetType: '대상 유형',
  result: '분석 결과', status: '처리 상태', processingTimeMs: '처리 시간(ms)',
  analysisVersion: '모델/규칙 버전', approvalStatus: '승인 상태', userRef: '사용자 참조',
  errorCode: '오류 코드', errorMessage: '오류 내용'
};
const set = (id, value) => { $(id).textContent = value ?? '—'; };
const unwrap = (result) => result.data ?? result;

async function api(path, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(base + path, { ...options, headers });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') loginMode();
    throw new Error(result.error?.message ?? result.message ?? `요청 실패 (${response.status})`);
  }
  return result;
}

function loginMode() {
  state.token = null;
  state.page = 1;
  closeLogDetail();
  sessionStorage.removeItem(tokenKey);
  $('appPage').hidden = true;
  $('loginPage').hidden = false;
  $('password').value = '';
}

function appMode(admin) {
  $('loginPage').hidden = true;
  $('appPage').hidden = false;
  set('loggedInUser', `관리자 · ${admin.username}`);
  showView('logs');
}

function showError(message = '') {
  set('globalError', message);
  $('globalError').hidden = !message;
}

function showView(view) {
  closeLogDetail();
  state.view = view;
  $('logsView').hidden = view !== 'logs';
  $('analysisView').hidden = view !== 'analysis';
  set('pageTitle', view === 'logs' ? '로그 확인' : 'AI 모델·규칙 관리');
  for (const button of document.querySelectorAll('[data-view]')) {
    button.classList.toggle('nav-active', button.dataset.view === view);
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  if (view === 'logs') loadLogs();
  else loadAnalysis();
}

function logValue(log, key) {
  const value = log[key];
  if (value == null) return '—';
  if (key === 'status') return statusLabels[value] ?? value;
  if (key === 'targetType') return ({ schedule: '일정', todo: '할 일' })[value] ?? value;
  if (key === 'eventType') return ({ processing: '처리', error: '오류' })[value] ?? value;
  if (key === 'createdAt' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return new Date(value).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
  }
  return value;
}

function row(values) {
  const tr = document.createElement('tr');
  for (const value of values) {
    const td = tr.insertCell();
    if (value instanceof Node) td.append(value);
    else td.textContent = value ?? '—';
  }
  return tr;
}

function messageRow(body, columns, message) {
  const tr = row([message]);
  tr.cells[0].colSpan = columns;
  body.replaceChildren(tr);
}

function detailButton(handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = '상세 보기';
  button.addEventListener('click', handler);
  return button;
}

function fillFields(id, fields, getValue) {
  const panel = $(id);
  panel.replaceChildren();
  for (const [key, label] of Object.entries(fields)) {
    const group = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = label;
    value.textContent = getValue(key) ?? '—';
    group.append(term, value);
    panel.append(group);
  }
}

async function loadLogs() {
  const body = $('logRows');
  closeLogDetail();
  $('prevPage').disabled = $('nextPage').disabled = true;
  showError();
  messageRow(body, 8, '불러오는 중…');
  const query = new URLSearchParams({ page: state.page, size: state.size });
  for (const key of ['logId', 'targetType', 'status']) {
    const value = $(key).value.trim();
    if (value) query.set(key, value);
  }
  try {
    const data = unwrap(await api(`/logs?${query}`));
    set('logSummary', `총 ${data.total}건`);
    set('pageLabel', `${data.page} / ${Math.max(1, Math.ceil(data.total / state.size))}`);
    $('prevPage').disabled = state.page <= 1;
    $('nextPage').disabled = state.page * state.size >= data.total;
    body.replaceChildren();
    if (!data.logs.length) messageRow(body, 8, '해당하는 분석 로그가 없습니다.');
    for (const log of data.logs) {
      const type = [logValue(log, 'eventType'), logValue(log, 'targetType')].filter((value) => value !== '—').join(' · ');
      const tr = row([
        log.logId, logValue(log, 'createdAt'), type || '—', log.result,
        logValue(log, 'status'), log.processingTimeMs == null ? '—' : `${log.processingTimeMs}ms`,
        log.analysisVersion, detailButton((event) => loadDetail(log.logId, event.currentTarget))
      ]);
      tr.cells[5].classList.add('log-duration');
      const statusCell = tr.cells[4];
      const badge = document.createElement('span');
      badge.className = 'log-status';
      badge.dataset.status = log.status;
      badge.textContent = statusCell.textContent;
      statusCell.replaceChildren(badge);
      body.append(tr);
    }
  } catch (error) {
    messageRow(body, 8, '조회 실패');
    showError(error.message);
  }
}

/* 로그 상세 요청과 원래 버튼 위치 */
function closeLogDetail(restoreFocus = false) {
  logDetailRequest += 1;
  $('detailPanel').hidden = true;
  state.log = null;
  if (restoreFocus && logDetailTrigger?.isConnected) {
    logDetailTrigger.focus();
  }
  logDetailTrigger = null;
}

async function loadDetail(id, trigger) {
  const request = ++logDetailRequest;
  showError();
  try {
    const log = unwrap(await api(`/logs/${encodeURIComponent(id)}`));
    if (request !== logDetailRequest || !trigger.isConnected) return;
    state.log = log;
    logDetailTrigger = trigger;
    set('detailLogId', logValue(log, 'logId'));
    set('detailStatus', logValue(log, 'status'));
    $('detailStatus').dataset.status = log.status ?? '';
    set('detailResult', logValue(log, 'result'));
    const { logId, status, result, ...metadataFields } = logFields;
    fillFields('detailItems', metadataFields, (key) => logValue(log, key));
    set('extracted', log.extracted == null ? '저장된 추출 결과 없음' : JSON.stringify(log.extracted, null, 2));
    $('detailPanel').hidden = false;
    $('detailPanel').scrollIntoView({ block: 'nearest' });
    $('closeDetail').focus({ preventScroll: true });
  } catch (error) {
    if (request === logDetailRequest) showError(error.message);
  }
}

function downloadLog() {
  if (!state.log) return;
  const rows = [['항목', '값'], ...Object.entries(logFields).map(([key, label]) => [label, logValue(state.log, key)])];
  rows.push(['추출값', JSON.stringify(state.log.extracted ?? null)]);
  const csv = rows.map((cells) => cells.map((value) => {
    const text = String(value ?? '');
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${String(state.log.logId).replace(/[^a-z\d_-]/gi, '_')}_분석로그.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ruleStatus = (rule) => rule.enabled == null ? '—' : rule.enabled ? '활성' : '비활성';

async function loadRule(id) {
  showError();
  try {
    const rule = unwrap(await api(`/rules/${encodeURIComponent(id)}`));
    fillFields('ruleDetail', { ruleId: '규칙 ID', name: '이름', keywords: '키워드', enabled: '상태', version: '버전' },
      (key) => key === 'enabled' ? ruleStatus(rule)
        : key === 'keywords' ? (rule.keywords ?? []).join(', ') || '없음' : rule[key]);
    $('ruleDetail').hidden = false;
  } catch (error) {
    showError(error.message);
  }
}

async function loadEvaluation() {
  const evaluation = unwrap(await api('/analysis/evaluation'));
  fillFields('evaluationFields', {
    evaluationStatus: '평가 상태', macroF1: 'Macro F1', scheduleF1: '일정 분류 F1',
    todoF1: '할 일 분류 F1', extractionAccuracy: '일정 추출 정확도', todoExtractionAccuracy: '할 일 추출 정확도'
  }, (key) => (key === 'evaluationStatus' ? evaluation[key] : evaluation.metrics?.[key]) ?? '미측정');
}

async function loadAnalysis() {
  showError();
  $('ruleDetail').hidden = true;
  const body = $('rulesList');
  messageRow(body, 6, '불러오는 중…');
  try {
    const [active, rules] = await Promise.all([api('/analysis/active'), api('/rules'), loadEvaluation()]);
    const config = unwrap(active);
    fillFields('activeFields', {
      name: '분석 이름', analysisType: '분석 방식', version: '현재 버전', status: '적용 상태', description: '설명'
    }, (key) => key === 'analysisType' && config[key] === 'rule_based' ? '규칙 기반' : config[key]);
    body.replaceChildren();
    const entries = unwrap(rules).rules;
    if (!entries.length) messageRow(body, 6, '등록된 규칙 메타데이터가 없습니다.');
    for (const rule of entries) {
      body.append(row([rule.ruleId, rule.name, rule.category, ruleStatus(rule), rule.version, detailButton(() => loadRule(rule.ruleId))]));
    }
  } catch (error) {
    messageRow(body, 6, '조회 실패');
    showError(error.message);
  }
}

$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  set('loginError', '');
  const button = $('loginForm').querySelector('button');
  button.disabled = true;
  try {
    const result = await api('/auth/login', {
      method: 'POST', body: JSON.stringify({ username: $('username').value.trim(), password: $('password').value })
    });
    const token = result.token ?? result.data?.token;
    const admin = result.admin ?? result.data?.admin;
    if (!token || !admin) throw new Error('로그인 응답을 확인할 수 없습니다.');
    state.token = token;
    sessionStorage.setItem(tokenKey, token);
    $('password').value = '';
    appMode(admin);
  } catch (error) {
    set('loginError', error.message);
  } finally {
    button.disabled = false;
  }
});
$('logoutButton').addEventListener('click', async () => {
  try { await api('/auth/logout', { method: 'POST' }); }
  catch (error) { set('loginError', error.message); }
  finally { loginMode(); }
});
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => showView(button.dataset.view));
}
$('filters').addEventListener('submit', (event) => {
  event.preventDefault();
  state.page = 1;
  loadLogs();
});
/* 새로고침 진행 표시와 중복 클릭 방지 */
function bindRefresh(id, load) {
  const button = $(id);
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-busy') === 'true') return;
    button.setAttribute('aria-busy', 'true');

    const minimumDuration = new Promise((resolve) => setTimeout(resolve, 320));
    try {
      await load();
    } catch (error) {
      showError(error.message);
    } finally {
      await minimumDuration;
      button.removeAttribute('aria-busy');
    }
  });
}

bindRefresh('refreshLogs', loadLogs);
$('prevPage').addEventListener('click', () => { state.page -= 1; loadLogs(); });
$('nextPage').addEventListener('click', () => { state.page += 1; loadLogs(); });
$('closeDetail').addEventListener('click', () => closeLogDetail(true));
$('downloadLog').addEventListener('click', downloadLog);
bindRefresh('refreshAnalysis', loadAnalysis);
bindRefresh('refreshEvaluation', () => {
  showError();
  return loadEvaluation();
});
if (state.token) {
  api('/auth/me').then((result) => {
    const admin = unwrap(result);
    appMode(admin.admin ?? admin);
  }).catch(loginMode);
}
