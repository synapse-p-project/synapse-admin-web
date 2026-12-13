(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const root = document.documentElement;
  document.addEventListener('pointerdown', () => { root.dataset.input = 'pointer'; }, true);
  document.addEventListener('keydown', (event) => {
    if (['Tab', 'Enter', ' ', 'Home', 'End'].includes(event.key) || event.key.startsWith('Arrow')) {
      root.dataset.input = 'keyboard';
    }
  }, true);

  const apiBase = '/api/v1/admin';
  const tokenKey = 'ssweekAdminToken';
  const pageSize = 20;
  let token = sessionStorage.getItem(tokenKey);
  let sessionRevision = 0;
  let viewRevision = 0;
  let detailRevision = 0;
  let currentView = 'logs';
  let page = 1;
  let total = 0;

  async function api(path, options = {}) {
    const revision = sessionRevision;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    let response;
    try {
      response = await fetch(apiBase + path, { ...options, headers, cache: 'no-store', redirect: 'error' });
    } catch {
      throw new Error('서버에 연결할 수 없습니다.');
    }
    if (!response.ok) {
      if (response.status === 401 && path !== '/auth/login' && revision === sessionRevision) {
        showLogin(path === '/auth/me' || path === '/auth/logout' ? '' : '세션이 만료되었습니다. 다시 로그인해주세요.');
      }
      const message = {
        401: path === '/auth/login' ? '아이디 또는 비밀번호를 확인해주세요.' : '다시 로그인해주세요.',
        403: '관리자 권한이 필요합니다.',
        404: '요청한 데이터를 찾을 수 없습니다.',
        429: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
        502: 'API 서버에 연결할 수 없습니다.',
        503: 'API 서버에 연결할 수 없습니다.',
        504: 'API 서버에 연결할 수 없습니다.',
      }[response.status] ?? '요청에 실패했습니다. (' + response.status + ')';
      throw Object.assign(new Error(message), { status: response.status });
    }
    if (path === '/auth/logout') return;
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('서버 응답 형식을 확인해주세요.');
    }
    return data;
  }

  function notice(id, message = '') {
    const node = byId(id);
    node.textContent = message;
    node.hidden = !message;
  }

  function formatDate(value) {
    const date = value == null || value === '' ? null : new Date(value);
    return date && Number.isFinite(date.getTime()) ? dateFormat.format(date) : '—';
  }

  function displayOption(options, value) {
    return Object.hasOwn(options, value) ? options[value] : { label: displayText(value) ?? '—', tone: 'neutral' };
  }

  function displayText(value) {
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (typeof value !== 'string' || !value.trim()) return null;
    return value
      .replace(/\bBearer\s+[^\s,;]+/gi, '[인증정보 숨김]')
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, '[인증정보 숨김]')
      .replace(/\b(?:password|passwd|authorization|access[_-]?token|refresh[_-]?token|token|api[_-]?key)\s*["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '[인증정보 숨김]')
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[이메일 숨김]')
      .replace(/(?:\+82[ .-]?)?\b0?1[016789][ .-]?\d{3,4}[ .-]?\d{4}\b/g, '[전화번호 숨김]')
      .replace(/\b\d{6}-[1-8]\d{6}\b/g, '[개인정보 숨김]');
  }

  const dateFormat = new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Seoul',
  });
  const types = {
    schedule: { label: '일정', tone: 'purple', icon: 'calendar' },
    todo: { label: '할 일', tone: 'mint', icon: 'task' },
  };
  const statuses = {
    success: { label: '성공', tone: 'mint' },
    failure: { label: '실패', tone: 'danger' },
    needs_review: { label: '검토 필요', tone: 'warning' },
  };

  function element(tag, value, className) {
    const node = document.createElement(tag);
    node.textContent = value ?? '—';
    if (className) node.className = className;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#icon-' + name);
    svg.append(use);
    return svg;
  }

  function badge({ label, tone, icon: iconName }) {
    const node = element('span', label, 'badge badge-' + tone);
    if (iconName) node.prepend(icon(iconName));
    return node;
  }

  function iconTile(name) {
    const tile = element('span', '', 'icon-tile');
    tile.append(icon(name));
    return tile;
  }

  function detailButton(label, onClick) {
    const node = element('button', label, 'control table-button');
    node.type = 'button';
    node.append(icon('right'));
    node.addEventListener('click', () => onClick(node));
    return node;
  }

  const themeKey = 'ssweek-admin-theme';
  const themeButtons = document.querySelectorAll('[data-theme-toggle]');

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    const label = dark ? '라이트 모드' : '다크 모드';
    for (const button of themeButtons) {
      button.replaceChildren(icon(dark ? 'sun' : 'moon'), element('span', label));
      button.setAttribute('aria-label', label + '로 전환');
    }
  }

  let savedTheme;
  try { savedTheme = localStorage.getItem(themeKey); } catch {}
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  setTheme(savedTheme ?? (systemTheme.matches ? 'dark' : 'light'));
  systemTheme.addEventListener('change', () => {
    if (!savedTheme) setTheme(systemTheme.matches ? 'dark' : 'light');
  });
  for (const button of themeButtons) {
    button.addEventListener('click', () => {
      savedTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(savedTheme);
      try { localStorage.setItem(themeKey, savedTheme); } catch {}
    });
  }

  const password = byId('password');
  const passwordToggle = byId('togglePassword');

  function showPassword(visible) {
    password.type = visible ? 'text' : 'password';
    passwordToggle.replaceChildren(icon(visible ? 'hide' : 'eye'));
    passwordToggle.setAttribute('aria-label', visible ? '비밀번호 숨기기' : '비밀번호 표시');
  }

  passwordToggle.addEventListener('click', () => showPassword(password.type === 'password'));

  function createDropdown(id, options) {
    const root = byId(id);
    const trigger = root.querySelector('button');
    const list = byId(id + 'Options');
    list.tabIndex = -1;
    const entries = [['', { label: '전체' }], ...Object.entries(options)];
    const items = entries.map(([, option], index) => {
      const item = element('div', option.label, 'select-option');
      item.id = id + 'Option' + index;
      item.setAttribute('role', 'option');
      item.append(icon('check'));
      item.addEventListener('click', () => select(index));
      list.append(item);
      return item;
    });
    let selected = 0;
    let activeIndex = 0;

    function updateSelection() {
      byId(id + 'Value').textContent = entries[selected][1].label;
      items.forEach((item, index) => {
        item.setAttribute('aria-selected', String(index === selected));
        item.lastElementChild.toggleAttribute('hidden', index !== selected);
      });
    }

    function highlight(index) {
      activeIndex = Math.max(0, Math.min(index, items.length - 1));
      items.forEach((item, index) => item.toggleAttribute('data-active', index === activeIndex));
      list.setAttribute('aria-activedescendant', items[activeIndex].id);
    }

    function open() {
      list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      list.focus({ preventScroll: true });
      highlight(selected);
    }

    function close(restoreFocus = false) {
      if (list.hidden) return;
      if (restoreFocus) trigger.focus({ preventScroll: true });
      list.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      list.removeAttribute('aria-activedescendant');
    }

    function select(index) {
      selected = index;
      updateSelection();
      close(true);
    }

    trigger.addEventListener('click', () => list.hidden ? open() : close());
    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open();
      }
    });
    list.addEventListener('keydown', (event) => {
      switch (event.key) {
        case 'ArrowDown': highlight(activeIndex + 1); break;
        case 'ArrowUp': highlight(activeIndex - 1); break;
        case 'Home': highlight(0); break;
        case 'End': highlight(items.length - 1); break;
        case 'Enter':
        case ' ': select(activeIndex); break;
        case 'Escape': close(true); break;
        default: return;
      }
      event.preventDefault();
    });
    document.addEventListener('pointerdown', (event) => {
      if (!root.contains(event.target)) close();
    });
    root.addEventListener('focusout', (event) => {
      // A click on an option can temporarily clear focus before its click handler runs.
      if (event.relatedTarget && !root.contains(event.relatedTarget)) close();
    });
    updateSelection();

    return {
      get value() { return entries[selected][0]; },
      reset() { selected = 0; updateSelection(); close(); },
    };
  }

  const typeFilter = createDropdown('targetType', types);
  const statusFilter = createDropdown('status', statuses);

  function registerDialog(id, closeIds) {
    const dialog = byId(id);
    let opener;
    let backdropPress = false;

    function isBackdrop(event) {
      if (event.target !== dialog) return false;
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX >= rect.right
        || event.clientY < rect.top || event.clientY >= rect.bottom;
    }

    for (const closeId of closeIds) {
      byId(closeId).addEventListener('click', () => dialog.close());
    }
    dialog.addEventListener('pointerdown', (event) => { backdropPress = isBackdrop(event); });
    dialog.addEventListener('click', (event) => {
      if (backdropPress && isBackdrop(event)) dialog.close();
      backdropPress = false;
    });
    dialog.addEventListener('close', () => {
      opener?.focus({ preventScroll: true });
      opener = null;
    });

    return (button) => {
      opener = button;
      backdropPress = false;
      dialog.showModal();
    };
  }

  const openDrawer = registerDialog('logDrawer', ['closeDetail']);
  const openRuleDialog = registerDialog('ruleDialog', ['closeRule', 'confirmRule']);
  const drawer = byId('logDrawer');
  const drawerBody = drawer.querySelector('.drawer-body');
  const toggleDetailSize = byId('toggleDetailSize');

  function setDrawerExpanded(expanded) {
    drawer.classList.toggle('drawer-expanded', expanded);
    toggleDetailSize.replaceChildren(
      icon(expanded ? 'collapse' : 'expand'),
      element('span', expanded ? '축소 보기' : '크게 보기'),
    );
  }

  toggleDetailSize.addEventListener('click', () => {
    setDrawerExpanded(!drawer.classList.contains('drawer-expanded'));
  });

  function renderFields(id, entries) {
    byId(id).replaceChildren(...entries.map(([label, value, className]) => {
      const field = element('div', '', className);
      field.append(element('dt', label), element('dd', value));
      return field;
    }));
  }

  const extractionLabels = { title: '제목', date: '날짜', time: '시간', location: '장소', dueDate: '기한' };

  function renderDetail(log, opener) {
    byId('drawerLogId').textContent = displayText(log.logId) ?? '—';
    byId('drawerBadges').replaceChildren(badge(displayOption(types, log.targetType)), badge(displayOption(statuses, log.status)));
    const processingTime = displayText(log.processingTimeMs);
    renderFields('detailItems', [
      ['발생 시각', formatDate(log.createdAt)], ['이벤트', displayText(log.eventType)],
      ['분석 결과', displayText(log.result)], ['분석 버전', displayText(log.analysisVersion)],
      ['처리 시간', processingTime == null ? null : processingTime + ' ms'], ['승인 상태', displayText(log.approvalStatus)],
    ]);

    const errorCode = displayText(log.errorCode);
    const errors = [];
    if (errorCode != null) errors.push(['오류 코드', errorCode, 'detail-error detail-wide']);
    // Server diagnostics can contain input messages or credentials.
    if (typeof log.errorMessage === 'string' && log.errorMessage.trim()) {
      errors.push(['오류 내용', '처리 중 오류가 발생했습니다.', 'detail-error detail-wide']);
    }
    byId('detailErrors').hidden = errors.length === 0;
    renderFields('detailErrorItems', errors);

    // Display only the schedule and task fields used by this UI.
    const extraction = Object.entries(extractionLabels).flatMap(([key, label]) => {
      const value = displayText(log.extracted?.[key]);
      return value === null ? [] : [[key, label, value]];
    });
    const hasExtraction = extraction.length > 0;
    const details = byId('rawExtraction');
    details.hidden = !hasExtraction;
    details.open = false;
    byId('noExtraction').hidden = hasExtraction;
    byId('extracted').textContent = hasExtraction
      ? JSON.stringify(Object.fromEntries(extraction.map(([key, , value]) => [key, value])), null, 2)
      : '';
    renderFields('extractedFields', extraction.map(([, label, value]) => [label, value]));
    setDrawerExpanded(false);
    openDrawer(opener);
    drawerBody.scrollTop = 0;
  }

  async function loadDetail(path, opener, render) {
    const request = ++detailRevision;
    const revision = viewRevision;
    notice('globalError');
    try {
      const data = await api(path);
      if (request === detailRevision && revision === viewRevision && opener.isConnected) render(data, opener);
    } catch (error) {
      if (request === detailRevision && revision === viewRevision) notice('globalError', error.message);
    }
  }

  function createLogRow(log) {
    const row = document.createElement('tr');
    const label = displayText(log.logId) ?? '—';
    row.append(element('td', label, 'log-id'), element('td', formatDate(log.createdAt)));
    row.insertCell().append(badge(displayOption(types, log.targetType)));
    row.append(element('td', displayText(log.result)));
    row.insertCell().append(badge(displayOption(statuses, log.status)));
    row.append(element('td', displayText(log.analysisVersion)));
    const cell = row.insertCell();
    if (log.logId != null && log.logId !== '') {
      const button = detailButton('상세 보기', (opener) => loadDetail('/logs/' + encodeURIComponent(log.logId), opener, renderDetail));
      button.setAttribute('aria-label', label + ' 상세 보기');
      cell.append(button);
    }
    return row;
  }

  function logPlaceholder(title, description) {
    const row = document.createElement('tr');
    const cell = row.insertCell();
    cell.colSpan = 7;
    cell.className = 'empty-state';
    cell.append(element('strong', title));
    if (description) cell.append(element('p', description, 'muted'));
    return row;
  }

  function updatePages(loading = false) {
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = element('strong', page);
    currentPage.setAttribute('aria-current', 'page');
    byId('pageLabel').replaceChildren(currentPage, element('span', '/ ' + pages));
    byId('prevPage').disabled = loading || page <= 1;
    byId('nextPage').disabled = loading || page >= pages;
  }

  async function loadLogs() {
    const revision = ++viewRevision;
    notice('globalError');
    const rows = byId('logRows');
    const query = new URLSearchParams({ page: String(page), size: String(pageSize) });
    for (const [key, value] of [
      ['targetType', typeFilter.value], ['status', statusFilter.value], ['logId', byId('logId').value.trim()],
    ]) {
      if (value) query.set(key, value);
    }
    updatePages(true);
    byId('logSummary').textContent = '불러오는 중…';
    rows.replaceChildren(logPlaceholder('불러오는 중…'));
    try {
      const data = await api('/logs?' + query);
      if (revision !== viewRevision) return;
      if (!Array.isArray(data.logs)) throw new Error('분석 로그 응답 형식을 확인해주세요.');
      total = Math.max(0, Number(data.total) || 0);
      const responsePage = Number(data.page);
      if (Number.isInteger(responsePage) && responsePage > 0) page = responsePage;
      byId('logSummary').textContent = '총 ' + total + '건';
      rows.replaceChildren(...(data.logs.length
        ? data.logs.map(createLogRow)
        : [logPlaceholder('검색 결과가 없습니다', '유형, 상태 또는 로그 ID를 바꿔 다시 검색해 보세요.')]));
      rows.closest('.table-scroll').scrollTop = 0;
      updatePages();
    } catch (error) {
      if (revision !== viewRevision) return;
      byId('logSummary').textContent = '조회 실패';
      rows.replaceChildren(logPlaceholder('분석 로그를 불러오지 못했습니다.'));
      notice('globalError', error.message);
    }
  }

  function createMetric(label, value, { mint = false, accuracy = false } = {}) {
    const classes = ['metric'];
    if (mint) classes.push('mint');
    if (accuracy) classes.push('accuracy');
    const metric = element('div', '', classes.join(' '));
    const text = displayText(value);
    metric.append(element('span', label, 'metric-label'),
      element('strong', text ?? '미측정', text == null ? 'metric-value unmeasured' : 'metric-value'));
    const percentage = typeof value === 'string' && value.trim().endsWith('%');
    const number = text == null ? NaN : Number(percentage ? value.trim().slice(0, -1) : text);
    const fraction = percentage || (accuracy && number > 1) ? number / 100 : number;
    if (Number.isFinite(fraction) && fraction >= 0 && fraction <= 1) {
      const progress = document.createElement('progress');
      progress.max = 1;
      progress.value = fraction;
      progress.setAttribute('aria-label', label);
      metric.append(progress);
    }
    return metric;
  }

  function renderActive(active) {
    const name = displayText(active.name);
    const status = displayText(active.status);
    byId('modelName').textContent = name ?? '모델 정보 없음';
    const badge = byId('modelStatus');
    badge.textContent = status ?? '상태 정보 없음';
    badge.classList.toggle('badge-mint', ['active', '활성'].includes(status));
    badge.classList.toggle('badge-neutral', !['active', '활성'].includes(status));
    renderFields('activeFields', [
      ['분석 방식', displayText(active.analysisType)], ['버전', displayText(active.version)], ['설명', displayText(active.description)],
    ]);
  }

  function renderEvaluation(evaluation) {
    byId('evaluationStatus').textContent = displayText(evaluation.evaluationStatus) ?? '';
    const metrics = evaluation.metrics ?? {};
    byId('f1Metrics').replaceChildren(
      createMetric('전체 F1', metrics.macroF1),
      createMetric('일정 F1', metrics.scheduleF1),
      createMetric('할 일 F1', metrics.todoF1, { mint: true }),
    );
    byId('accuracyMetrics').replaceChildren(
      createMetric('일정 추출 정확도', metrics.extractionAccuracy, { accuracy: true }),
      createMetric('할 일 추출 정확도', metrics.todoExtractionAccuracy, { accuracy: true, mint: true }),
    );
  }

  function renderRule(rule, opener) {
    byId('ruleName').textContent = displayText(rule.name) ?? '규칙 이름 없음';
    byId('ruleVersion').textContent = displayText(rule.version) ?? '버전 정보 없음';
    const keywords = Array.isArray(rule.keywords) ? rule.keywords.map(displayText).filter((value) => value !== null) : [];
    byId('ruleKeywords').replaceChildren(...(keywords.length
      ? keywords.map((label) => badge({ label, tone: 'purple' }))
      : [element('p', '등록된 키워드가 없습니다.', 'muted')]));
    openRuleDialog(opener);
  }

  function renderRules(data) {
    if (!Array.isArray(data.rules)) throw new Error('규칙 목록 응답 형식을 확인해주세요.');
    if (!data.rules.length) {
      notice('rulesNotice', '등록된 규칙 메타데이터가 없습니다.');
      return;
    }
    byId('rulesList').replaceChildren(...data.rules.map((rule) => {
      const item = element('div', '', 'rule-item');
      const copy = document.createElement('div');
      const name = displayText(rule.name) ?? '규칙 이름 없음';
      copy.append(element('strong', name), element('span', displayText(rule.version), 'muted'));
      item.append(iconTile('rule'), copy);
      if (rule.ruleId != null && rule.ruleId !== '') {
        const button = detailButton('상세 보기', (opener) => loadDetail('/rules/' + encodeURIComponent(rule.ruleId), opener, renderRule));
        button.setAttribute('aria-label', name + ' 상세 보기');
        item.append(button);
      }
      return item;
    }));
  }

  function clearDashboard() {
    for (const id of ['logRows', 'logSummary', 'pageLabel', 'loggedInUser', 'modelName', 'modelStatus', 'activeFields',
      'evaluationStatus', 'f1Metrics', 'accuracyMetrics', 'rulesList', 'drawerLogId', 'drawerBadges', 'detailItems',
      'detailErrorItems', 'extractedFields', 'extracted', 'ruleName', 'ruleVersion', 'ruleKeywords']) {
      byId(id).replaceChildren();
    }
    for (const id of ['globalError', 'activeNotice', 'evaluationNotice', 'rulesNotice']) notice(id);
  }

  async function loadAnalysis() {
    const revision = ++viewRevision;
    notice('globalError');
    for (const id of ['modelName', 'modelStatus', 'activeFields', 'evaluationStatus', 'f1Metrics', 'accuracyMetrics', 'rulesList']) {
      byId(id).replaceChildren();
    }
    const sections = [
      ['/analysis/active', 'activeNotice', renderActive],
      ['/analysis/evaluation', 'evaluationNotice', renderEvaluation],
      ['/rules', 'rulesNotice', renderRules],
    ];
    await Promise.all(sections.map(async ([path, id, render]) => {
      notice(id, '불러오는 중…');
      try {
        const data = await api(path);
        if (revision !== viewRevision) return;
        notice(id);
        render(data);
      } catch (error) {
        if (revision !== viewRevision) return;
        notice(id, [404, 501].includes(error.status) ? '미연동 · 사용할 수 있는 데이터가 없습니다.' : error.message);
      }
    }));
  }

  const tabs = document.querySelectorAll('[data-view]');
  const form = byId('loginForm');
  const loginButton = byId('loginButton');
  const logoutButton = byId('logoutButton');

  function showView(view) {
    currentView = view;
    byId('logsView').hidden = view !== 'logs';
    byId('analysisView').hidden = view !== 'analysis';
    for (const tab of tabs) {
      if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    byId('currentMenu').textContent = view === 'logs' ? '분석 로그' : 'AI 모델·규칙';
    byId('contentScroll').scrollTop = 0;
    if (view === 'logs') loadLogs();
    else loadAnalysis();
  }

  function showLogin(message = '') {
    sessionRevision += 1;
    viewRevision += 1;
    const wasSignedIn = !byId('appPage').hidden;
    token = null;
    sessionStorage.removeItem(tokenKey);
    byId('appPage').hidden = true;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    clearDashboard();
    password.value = '';
    showPassword(false);
    byId('loginPage').hidden = false;
    notice('loginError', message);
    if (wasSignedIn) byId('username').focus({ preventScroll: true });
  }

  function showDashboard(admin) {
    if (typeof admin?.username !== 'string' || !admin.username.trim()) {
      throw new Error('관리자 응답을 확인할 수 없습니다.');
    }
    byId('loggedInUser').textContent = displayText(admin.username) ?? '관리자';
    byId('loginPage').hidden = true;
    byId('appPage').hidden = false;
    showView(currentView);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (loginButton.disabled) return;
    loginButton.disabled = true;
    notice('loginError');
    try {
      const result = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: byId('username').value, password: password.value }),
      });
      const newToken = result.token || result.data?.token;
      const admin = result.admin || result.data?.admin;
      if (typeof newToken !== 'string' || !newToken.trim()) throw new Error('관리자 세션을 확인할 수 없습니다.');
      sessionStorage.setItem(tokenKey, newToken);
      token = newToken;
      sessionRevision += 1;
      password.value = '';
      showPassword(false);
      showDashboard(admin);
      byId('navLogs').focus({ preventScroll: true });
    } catch (error) {
      showLogin(error.message);
    } finally {
      loginButton.disabled = false;
    }
  });

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // End the local session even if the server is unavailable.
    } finally {
      showLogin();
      form.reset();
      byId('filters').reset();
      typeFilter.reset();
      statusFilter.reset();
      currentView = 'logs';
      page = 1;
      total = 0;
      logoutButton.disabled = false;
    }
  });

  tabs.forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)));
  byId('filters').addEventListener('submit', (event) => {
    event.preventDefault();
    page = 1;
    loadLogs();
  });
  byId('refreshLogs').addEventListener('click', loadLogs);
  byId('refreshAnalysis').addEventListener('click', loadAnalysis);
  byId('prevPage').addEventListener('click', () => { if (page > 1) { page -= 1; loadLogs(); } });
  byId('nextPage').addEventListener('click', () => { if (page * pageSize < total) { page += 1; loadLogs(); } });

  if (token) {
    loginButton.disabled = true;
    api('/auth/me')
      .then((result) => showDashboard(result.data || result))
      .catch((error) => showLogin(error.status === 401 ? '' : error.message))
      .finally(() => { loginButton.disabled = false; });
  }
})();
