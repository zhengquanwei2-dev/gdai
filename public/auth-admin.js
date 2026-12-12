// Moshu Studio — Web Login/Register Gate & Full Admin Console
(() => {
  const state = {
    user: null,
    authChecked: false,
    gateVisible: false,
    config: { allowRegistration: true, requireInviteCode: false, announcement: '' },
    authTab: 'login',
    adminTab: 'overview',
    adminOpen: false,
    userSearch: '',
  };

  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const fmtTime = (iso) => {
    if (!iso) return '从未';
    const s = String(iso).replace('T', ' ');
    return s.length >= 16 ? s.slice(5, 16) : s;
  };

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';
    const isProtectedApi = url.includes('/api/') && !url.includes('/api/auth/');
    // Avoid background pollers spamming 401 and interrupting user typing while login gate is open
    if (isProtectedApi && state.gateVisible && !state.user) {
      return new Response(
        JSON.stringify({ ok: false, code: 'AUTH_REQUIRED', error: '请先登录果冻AI 账号' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }
    const res = await nativeFetch(...args);
    try {
      if (res.status === 401 && isProtectedApi) {
        const hadUser = Boolean(state.user);
        state.user = null;
        // Only open/re-render gate if it is NOT already visible (never wipe user input!)
        if (!state.gateVisible) {
          showAuthGate(hadUser ? '登录状态已失效，请重新登录' : '');
        }
      }
    } catch {}
    return res;
  };

  async function apiJson(path, opts = {}) {
    const res = await nativeFetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `请求失败 (${res.status})`);
    return data;
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._authTimer);
    el._authTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function ensureAuthGateEl() {
    let el = document.getElementById('moshu-auth-gate');
    if (!el) {
      el = document.createElement('div');
      el.id = 'moshu-auth-gate';
      el.className = 'moshu-auth-gate';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', '账号登录与注册');
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }

  function ensureAdminOverlayEl() {
    let el = document.getElementById('moshu-admin-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'moshu-admin-overlay';
      el.className = 'moshu-admin-overlay';
      el.setAttribute('aria-label', '管理员后台');
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }

  function showAuthGate(errorMsg = '') {
    const gate = ensureAuthGateEl();
    state.gateVisible = true;
    gate.hidden = false;
    const allowReg = state.config.allowRegistration !== false;
    if (!allowReg && state.authTab === 'register') state.authTab = 'login';
    const isReg = state.authTab === 'register';

    gate.innerHTML = `
      <div class="moshu-auth-card">
        <div class="moshu-auth-brand">
          <img src="/brand.svg" alt="果冻AI" />
          <div>
            <h1>果冻AI · 创作工作台</h1>
            <p>${isReg ? '创建新账号，开启云端 AI 创作空间' : '登录后继续你的云端项目与创作'}</p>
          </div>
        </div>
        <div class="moshu-auth-tabs" role="tablist" aria-label="登录或注册方式">
          <button type="button" role="tab" class="moshu-auth-tab" data-auth-tab="login" aria-selected="${!isReg}">账号登录</button>
          <button type="button" role="tab" class="moshu-auth-tab" data-auth-tab="register" aria-selected="${isReg}" ${allowReg ? '' : 'disabled title="管理员已关闭注册"'}>${allowReg ? '注册账号' : '注册已关闭'}</button>
        </div>
        <form class="moshu-auth-form" id="moshu-auth-form">
          ${errorMsg ? `<div class="moshu-auth-error" role="alert">${esc(errorMsg)}</div>` : ''}
          <div class="moshu-field">
            <label for="moshu-u">用户名</label>
            <input id="moshu-u" name="username" autocomplete="username" required minlength="3" maxlength="32" placeholder="${isReg ? '3–32 位字母/数字/下划线' : '输入用户名'}" />
          </div>
          ${isReg ? `
          <div class="moshu-field">
            <label for="moshu-n">显示昵称（可选）</label>
            <input id="moshu-n" name="displayName" maxlength="40" placeholder="例如：果冻创作者" />
          </div>` : ''}
          <div class="moshu-field">
            <label for="moshu-p">密码</label>
            <div class="moshu-pw-wrap">
              <input id="moshu-p" name="password" type="password" autocomplete="${isReg ? 'new-password' : 'current-password'}" required minlength="6" maxlength="128" placeholder="${isReg ? '至少 6 位密码' : '输入登录密码'}" />
              <button type="button" class="moshu-pw-toggle" id="moshu-p-toggle" aria-label="显示密码" aria-pressed="false">显示</button>
            </div>
          </div>
          ${isReg && state.config.requireInviteCode ? `
          <div class="moshu-field">
            <label for="moshu-ic">邀请码</label>
            <input id="moshu-ic" name="inviteCode" required maxlength="64" placeholder="请输入管理员提供的邀请码" />
          </div>` : ''}
          <button type="submit" class="moshu-btn-primary" id="moshu-auth-submit">${isReg ? '注册并进入工作台' : '登录工作台'}</button>
        </form>
      </div>
    `;

    gate.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        state.authTab = btn.dataset.authTab;
        showAuthGate('');
      });
    });

    const pwInput = gate.querySelector('#moshu-p');
    const pwToggle = gate.querySelector('#moshu-p-toggle');
    pwToggle?.addEventListener('click', () => {
      if (!pwInput) return;
      const showing = pwInput.type === 'text';
      pwInput.type = showing ? 'password' : 'text';
      pwToggle.textContent = showing ? '显示' : '隐藏';
      pwToggle.setAttribute('aria-label', showing ? '显示密码' : '隐藏密码');
      pwToggle.setAttribute('aria-pressed', String(!showing));
    });

    const form = gate.querySelector('#moshu-auth-form');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const submitBtn = gate.querySelector('#moshu-auth-submit');
      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());
      submitBtn.disabled = true;
      submitBtn.textContent = isReg ? '正在注册…' : '正在登录…';
      try {
        const res = await apiJson(isReg ? '/api/auth/register' : '/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        state.user = res.user;
        state.config = res.config || state.config;
        state.gateVisible = false;
        gate.hidden = true;
        renderSidebarAccount();
        renderAnnouncement();
        showToast(isReg ? `欢迎加入，${res.user.displayName}` : `欢迎回来，${res.user.displayName}`);
        // Reload workspace cleanly so app.js boots with authenticated session cookie
        window.location.reload();
      } catch (err) {
        showAuthGate(err.message);
      }
    });

    setTimeout(() => gate.querySelector('#moshu-u')?.focus(), 40);
  }

  function renderAnnouncement() {
    const main = document.getElementById('main');
    if (!main) return;
    let bar = document.getElementById('moshu-announce-banner');
    const text = (state.config?.announcement || '').trim();
    if (!text) {
      bar?.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'moshu-announce-banner';
      bar.className = 'moshu-announce-banner';
      const topbar = document.getElementById('topbar');
      if (topbar?.nextSibling) main.insertBefore(bar, topbar.nextSibling);
      else main.prepend(bar);
    }
    bar.innerHTML = `<span>📢 ${esc(text)}</span><button type="button" class="moshu-btn-secondary" style="padding:3px 8px;font-size:12px" id="moshu-announce-close">知道了</button>`;
    bar.querySelector('#moshu-announce-close')?.addEventListener('click', () => bar.remove());
  }

  function renderSidebarAccount() {
    const sideBottom = document.querySelector('.side-bottom');
    if (!sideBottom || !state.user) return;
    const meta = sideBottom.querySelector('.space-user-meta');
    if (meta) {
      const roleTag = state.user.role === 'admin' ? '管理员' : '成员';
      meta.innerHTML = `<strong>${esc(state.user.displayName)}</strong><small>@${esc(state.user.username)} · ${roleTag}</small>`;
    }
    let bar = document.getElementById('moshu-account-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'moshu-account-bar';
      bar.className = 'moshu-account-bar';
      const userBtn = sideBottom.querySelector('.space-user');
      if (userBtn) sideBottom.insertBefore(bar, userBtn);
      else sideBottom.appendChild(bar);
    }
    bar.innerHTML = `
      ${state.user.role === 'admin' ? '<button type="button" class="moshu-account-pill admin-pill" data-moshu-act="open-admin">管理后台</button>' : ''}
      <button type="button" class="moshu-account-pill" data-moshu-act="change-pw">改密</button>
      <button type="button" class="moshu-account-pill" data-moshu-act="logout">退出</button>
    `;
    bar.querySelector('[data-moshu-act="open-admin"]')?.addEventListener('click', () => openAdminConsole());
    bar.querySelector('[data-moshu-act="change-pw"]')?.addEventListener('click', () => openChangePasswordDialog());
    bar.querySelector('[data-moshu-act="logout"]')?.addEventListener('click', async () => {
      try { await apiJson('/api/auth/logout', { method: 'POST', body: '{}' }); } catch {}
      state.user = null;
      showAuthGate('');
    });
  }

  function openChangePasswordDialog() {
    const dlg = document.getElementById('dialog');
    const content = document.getElementById('dialog-content');
    if (!dlg || !content) return;
    content.innerHTML = `
      <div class="moshu-dialog-body">
        <h3 style="margin:0 0 14px;font-size:17px">修改登录密码</h3>
        <form id="moshu-chpw-form" class="moshu-auth-form">
          <div id="moshu-chpw-err"></div>
          <div class="moshu-field"><label for="moshu-chpw-cur">当前密码</label><input id="moshu-chpw-cur" name="currentPassword" type="password" autocomplete="current-password" required /></div>
          <div class="moshu-field"><label for="moshu-chpw-new">新密码（至少 6 位）</label><input id="moshu-chpw-new" name="newPassword" type="password" autocomplete="new-password" minlength="6" required /></div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px">
            <button type="button" class="moshu-btn-secondary" id="moshu-chpw-cancel">取消</button>
            <button type="submit" class="moshu-btn-primary">保存新密码</button>
          </div>
        </form>
      </div>
    `;
    dlg.showModal();
    content.querySelector('#moshu-chpw-cancel')?.addEventListener('click', () => dlg.close());
    content.querySelector('#moshu-chpw-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.currentTarget);
      try {
        await apiJson('/api/auth/change-password', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(fd.entries())),
        });
        dlg.close();
        showToast('密码已修改，其他设备会话已自动下线');
      } catch (err) {
        content.querySelector('#moshu-chpw-err').innerHTML = `<div class="moshu-auth-error">${esc(err.message)}</div>`;
      }
    });
  }

  // ==================== ADMIN CONSOLE ====================
  async function openAdminConsole(tab = state.adminTab) {
    if (state.user?.role !== 'admin') {
      showToast('仅管理员可进入管理后台');
      return;
    }
    state.adminTab = tab;
    state.adminOpen = true;
    const overlay = ensureAdminOverlayEl();
    overlay.hidden = false;
    await renderAdminShell();
  }

  function closeAdminConsole() {
    state.adminOpen = false;
    const overlay = document.getElementById('moshu-admin-overlay');
    if (overlay) overlay.hidden = true;
    if (location.hash === '#/admin') location.hash = '#/';
  }

  async function renderAdminShell() {
    const overlay = ensureAdminOverlayEl();
    const tabs = [
      ['overview', '系统概览'],
      ['users', '用户管理'],
      ['sessions', '在线会话'],
      ['projects', '全站项目'],
      ['audit', '审计日志'],
    ];
    overlay.innerHTML = `
      <div class="moshu-admin-shell" role="dialog" aria-modal="true" aria-label="模枢管理员后台">
        <header class="moshu-admin-head">
          <h2>模枢管理员后台 <span class="moshu-badge admin">ADMIN</span></h2>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="moshu-btn-secondary" id="moshu-admin-refresh">刷新</button>
            <button type="button" class="moshu-btn-secondary" id="moshu-admin-close">关闭</button>
          </div>
        </header>
        <nav class="moshu-admin-tabs" role="tablist" aria-label="管理员后台导航">
          ${tabs.map(([id, label]) => `<button type="button" role="tab" class="moshu-admin-tab" data-admin-tab="${id}" aria-selected="${state.adminTab === id}">${label}</button>`).join('')}
        </nav>
        <div class="moshu-admin-body" id="moshu-admin-body" tabindex="0"><p class="moshu-muted">正在加载数据…</p></div>
      </div>
    `;

    overlay.onclick = (ev) => {
      if (ev.target === overlay) closeAdminConsole();
    };
    overlay.querySelector('#moshu-admin-close')?.addEventListener('click', closeAdminConsole);
    overlay.querySelector('#moshu-admin-refresh')?.addEventListener('click', () => loadAdminTab());
    overlay.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.adminTab = btn.dataset.adminTab;
        renderAdminShell();
      });
    });

    await loadAdminTab();
  }

  async function loadAdminTab() {
    const body = document.getElementById('moshu-admin-body');
    if (!body) return;
    try {
      if (state.adminTab === 'overview') await renderOverviewTab(body);
      else if (state.adminTab === 'users') await renderUsersTab(body);
      else if (state.adminTab === 'sessions') await renderSessionsTab(body);
      else if (state.adminTab === 'projects') await renderProjectsTab(body);
      else if (state.adminTab === 'audit') await renderAuditTab(body);
    } catch (err) {
      body.innerHTML = `<div class="moshu-auth-error">${esc(err.message)}</div>`;
    }
  }

  async function renderOverviewTab(body) {
    const data = await apiJson('/api/admin/overview');
    const s = data.stats;
    const sys = data.system;
    const cfg = data.config;
    const upMin = Math.floor((sys.uptimeSeconds || 0) / 60);

    body.innerHTML = `
      <div class="moshu-kpi-grid">
        <div class="moshu-kpi-card"><small>注册用户（启用）</small><strong>${s.totalUsers} <span class="moshu-kpi-sub">/ ${s.activeUsers}</span></strong></div>
        <div class="moshu-kpi-card"><small>当前在线会话</small><strong>${s.activeSessions}</strong></div>
        <div class="moshu-kpi-card"><small>全站项目</small><strong>${s.projects}</strong></div>
        <div class="moshu-kpi-card"><small>创作任务 / 配音</small><strong>${s.tasks} / ${s.speechTasks}</strong></div>
        <div class="moshu-kpi-card"><small>作品素材数</small><strong>${s.assets}</strong></div>
        <div class="moshu-kpi-card"><small>服务运行 / 内存</small><strong>${upMin}m <span class="moshu-kpi-sub">· ${sys.memoryRssMb}MB</span></strong></div>
      </div>

      <div class="moshu-panel-card">
        <h3 style="margin:0 0 10px;font-size:15px">注册策略与全站公告</h3>
        <form id="moshu-cfg-form" class="moshu-auth-form">
          <div class="moshu-switch-row">
            <label class="moshu-switch-label" for="moshu-cfg-allow-reg">
              <strong>允许新用户自主注册</strong>
              <div class="moshu-switch-desc">关闭后仅管理员可手动创建账号</div>
            </label>
            <input id="moshu-cfg-allow-reg" class="moshu-checkbox" type="checkbox" name="allowRegistration" ${cfg.allowRegistration ? 'checked' : ''} />
          </div>
          <div class="moshu-switch-row">
            <label class="moshu-switch-label" for="moshu-cfg-req-invite">
              <strong>注册需填写邀请码</strong>
              <div class="moshu-switch-desc">开启后注册页面会要求校验下方邀请码</div>
            </label>
            <input id="moshu-cfg-req-invite" class="moshu-checkbox" type="checkbox" name="requireInviteCode" ${cfg.requireInviteCode ? 'checked' : ''} />
          </div>
          <div class="moshu-field">
            <label for="moshu-cfg-invite">注册邀请码</label>
            <input id="moshu-cfg-invite" name="inviteCode" value="${esc(cfg.inviteCode)}" placeholder="开启邀请码注册时必填" />
          </div>
          <div class="moshu-field">
            <label for="moshu-cfg-announce">全站公告横幅（留空则隐藏）</label>
            <textarea id="moshu-cfg-announce" name="announcement" rows="2" placeholder="例如：今晚 23:00 升级模型服务…">${esc(cfg.announcement)}</textarea>
          </div>
          <div style="display:flex;justify-content:flex-end">
            <button type="submit" class="moshu-btn-primary">保存系统策略</button>
          </div>
        </form>
      </div>
    `;

    body.querySelector('#moshu-cfg-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.currentTarget;
      try {
        const res = await apiJson('/api/admin/config', {
          method: 'PUT',
          body: JSON.stringify({
            allowRegistration: f.allowRegistration.checked,
            requireInviteCode: f.requireInviteCode.checked,
            inviteCode: f.inviteCode.value,
            announcement: f.announcement.value,
          }),
        });
        state.config = res.config;
        renderAnnouncement();
        showToast('系统注册策略与公告已保存');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  async function renderUsersTab(body) {
    const qParam = state.userSearch ? `?q=${encodeURIComponent(state.userSearch)}` : '';
    const data = await apiJson(`/api/admin/users${qParam}`);
    body.innerHTML = `
      <div class="moshu-panel-card">
        <h3 style="margin:0 0 10px;font-size:15px">新建用户账号</h3>
        <form id="moshu-create-user" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end">
          <div class="moshu-field"><label for="moshu-cu-u">用户名</label><input id="moshu-cu-u" name="username" required minlength="3" placeholder="例如 zhangsan" /></div>
          <div class="moshu-field"><label for="moshu-cu-n">昵称</label><input id="moshu-cu-n" name="displayName" placeholder="显示名称" /></div>
          <div class="moshu-field"><label for="moshu-cu-p">初始密码</label><input id="moshu-cu-p" name="password" type="password" required minlength="6" placeholder="至少 6 位" /></div>
          <div class="moshu-field"><label for="moshu-cu-r">角色</label>
            <select id="moshu-cu-r" name="role"><option value="user">普通成员</option><option value="admin">管理员</option></select>
          </div>
          <button type="submit" class="moshu-btn-primary" style="height:41px">创建账号</button>
        </form>
      </div>

      <div class="moshu-admin-toolbar">
        <strong>用户列表（${data.users.length}）</strong>
        <div class="moshu-search-bar">
          <input id="moshu-user-q" class="moshu-search-input" aria-label="搜索用户名或昵称" value="${esc(state.userSearch)}" placeholder="搜索用户名或昵称…" />
          <button type="button" class="moshu-btn-secondary" id="moshu-user-search-btn">搜索</button>
        </div>
      </div>

      <div class="moshu-admin-list">
        ${data.users.map((u) => `
          <div class="moshu-user-row">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <strong>${esc(u.displayName)}</strong>
                <span class="moshu-muted" style="font-size:13px">@${esc(u.username)}</span>
                <span class="moshu-badge ${u.role === 'admin' ? 'admin' : 'user'}">${u.role === 'admin' ? '管理员' : '成员'}</span>
                ${u.status !== 'active' ? '<span class="moshu-badge disabled">已停用</span>' : ''}
              </div>
              <div class="moshu-muted" style="font-size:12px;margin-top:4px">
                在线会话：${u.activeSessions} · 最近登录：${fmtTime(u.lastLoginAt)} · 创建：${fmtTime(u.createdAt)}
              </div>
            </div>
            <div class="moshu-user-actions">
              <button type="button" class="moshu-btn-secondary" data-u-act="toggle-status" data-uid="${u.id}" data-val="${u.status === 'active' ? 'disabled' : 'active'}">${u.status === 'active' ? '停用' : '启用'}</button>
              <button type="button" class="moshu-btn-secondary" data-u-act="toggle-role" data-uid="${u.id}" data-val="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? '降为成员' : '设为管理'}</button>
              <button type="button" class="moshu-btn-secondary" data-u-act="reset-pw" data-uid="${u.id}" data-uname="${esc(u.username)}">重置密码</button>
              <button type="button" class="moshu-btn-secondary" data-u-act="kick" data-uid="${u.id}">下线</button>
              ${u.id !== state.user.id ? `<button type="button" class="moshu-btn-danger" data-u-act="delete" data-uid="${u.id}" data-uname="${esc(u.username)}">删除</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    body.querySelector('#moshu-create-user')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.currentTarget);
      try {
        await apiJson('/api/admin/users', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
        showToast('用户已创建');
        await renderUsersTab(body);
      } catch (err) {
        showToast(err.message);
      }
    });

    const doSearch = () => {
      state.userSearch = body.querySelector('#moshu-user-q')?.value || '';
      renderUsersTab(body);
    };
    body.querySelector('#moshu-user-search-btn')?.addEventListener('click', doSearch);
    body.querySelector('#moshu-user-q')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });

    body.querySelectorAll('[data-u-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const { uAct, uid, val, uname } = btn.dataset;
        try {
          if (uAct === 'toggle-status') {
            await apiJson(`/api/admin/users/${uid}`, { method: 'PATCH', body: JSON.stringify({ status: val }) });
            showToast(val === 'active' ? '账号已启用' : '账号已停用并强制下线');
          } else if (uAct === 'toggle-role') {
            await apiJson(`/api/admin/users/${uid}`, { method: 'PATCH', body: JSON.stringify({ role: val }) });
            showToast('角色已更新');
          } else if (uAct === 'reset-pw') {
            const np = window.prompt(`请输入「${uname}」的新密码（至少 6 位）：`);
            if (!np) return;
            await apiJson(`/api/admin/users/${uid}/reset-password`, { method: 'POST', body: JSON.stringify({ newPassword: np }) });
            showToast('密码已重置，旧会话已失效');
          } else if (uAct === 'kick') {
            const r = await apiJson(`/api/admin/users/${uid}/revoke-sessions`, { method: 'POST', body: '{}' });
            showToast(`已强制下线 ${r.revoked} 个设备会话`);
          } else if (uAct === 'delete') {
            if (!window.confirm(`确认彻底删除账号「${uname}」？`)) return;
            await apiJson(`/api/admin/users/${uid}`, { method: 'DELETE' });
            showToast('用户已删除');
          }
          await renderUsersTab(body);
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  async function renderSessionsTab(body) {
    const data = await apiJson('/api/admin/sessions');
    body.innerHTML = `
      <div class="moshu-admin-toolbar"><strong>活跃会话列表（${data.sessions.length}）</strong></div>
      <div class="moshu-admin-list">
        ${data.sessions.map((s) => `
          <div class="moshu-user-row">
            <div>
              <strong>${esc(s.displayName)}</strong> <span class="moshu-muted">@${esc(s.username)}</span>
              ${s.isCurrent ? '<span class="moshu-badge user">当前设备</span>' : ''}
              <div class="moshu-muted" style="font-size:12px;margin-top:4px">IP：${esc(s.ip || '-')} · 最近活跃：${fmtTime(s.lastUsedAt)} · 过期：${fmtTime(s.expiresAt)}</div>
              <div class="moshu-muted" style="font-size:11.5px;margin-top:2px;word-break:break-all">${esc(s.userAgent || '')}</div>
            </div>
            ${s.isCurrent ? '' : `<button type="button" class="moshu-btn-danger" data-kick-sess="${s.id}">踢下线</button>`}
          </div>
        `).join('')}
      </div>
    `;
    body.querySelectorAll('[data-kick-sess]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiJson(`/api/admin/sessions/${btn.dataset.kickSess}`, { method: 'DELETE' });
          showToast('会话已强制下线');
          await renderSessionsTab(body);
        } catch (err) { showToast(err.message); }
      });
    });
  }

  async function renderProjectsTab(body) {
    const data = await apiJson('/api/admin/projects');
    body.innerHTML = `
      <div class="moshu-admin-toolbar"><strong>全站项目总览（${data.projects.length}）</strong></div>
      <div class="moshu-admin-list">
        ${data.projects.length ? data.projects.map((p) => `
          <div class="moshu-user-row">
            <div>
              <strong>${esc(p.title)}</strong>
              <div class="moshu-muted" style="font-size:12px;margin-top:4px">对话：${p.messageCount} · 任务：${p.taskCount} · 作品：${p.assetCount} · 更新：${fmtTime(p.updatedAt)}</div>
            </div>
            <button type="button" class="moshu-btn-secondary" data-open-proj="${p.id}">打开项目</button>
          </div>
        `).join('') : '<div class="moshu-panel-card moshu-muted">暂无项目记录</div>'}
      </div>
    `;
    body.querySelectorAll('[data-open-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAdminConsole();
        location.hash = `#/project/${encodeURIComponent(btn.dataset.openProj)}`;
      });
    });
  }

  async function renderAuditTab(body) {
    const data = await apiJson('/api/admin/audit?limit=80');
    body.innerHTML = `
      <div class="moshu-admin-toolbar"><strong>安全审计日志（最近 ${data.logs.length} 条）</strong></div>
      <div class="moshu-admin-list">
        ${data.logs.map((l) => `
          <div class="moshu-user-row">
            <div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <strong>${esc(l.action)}</strong>
                <span class="moshu-badge user">@${esc(l.actorName)}</span>
                ${l.target ? `<span class="moshu-muted" style="font-size:12.5px">→ ${esc(l.target)}</span>` : ''}
              </div>
              <div class="moshu-muted" style="font-size:12px;margin-top:3px">${esc(l.detail)} · IP: ${esc(l.ip || '-')} · ${fmtTime(l.createdAt)}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  async function bootstrapAuth() {
    try {
      const me = await apiJson('/api/auth/me');
      state.authChecked = true;
      state.config = me.config || state.config;
      if (me.authenticated && me.user) {
        state.user = me.user;
        state.gateVisible = false;
        const gate = document.getElementById('moshu-auth-gate');
        if (gate) gate.hidden = true;
        renderSidebarAccount();
        renderAnnouncement();
        if (location.hash === '#/admin' && me.user.role === 'admin') {
          openAdminConsole('overview');
        }
      } else if (!state.gateVisible) {
        showAuthGate('');
      }
    } catch {
      // Ignore if offline
    }
  }

  window.addEventListener('hashchange', () => {
    if (location.hash === '#/admin' && state.user?.role === 'admin') {
      openAdminConsole('overview');
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && state.adminOpen) {
      closeAdminConsole();
    }
  });

  window.__moshuAuth = {
    getUser: () => state.user,
    openAdmin: () => openAdminConsole('overview'),
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapAuth);
  } else {
    bootstrapAuth();
  }
})();
