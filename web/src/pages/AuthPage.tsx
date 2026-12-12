import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import legalVersions from '../../../public/legal-versions.json';
import { api } from '../core/api';
import { parseLocation, routeToPath, useRouter, type AppRoute } from '../core/router';
import { useAuth, useProjects, useTheme, useToast } from '../core/store';
import type { StudioKind } from '../core/types';
import { useHumanChallenge } from '../core/useHumanChallenge';
import { MobileBottomSheet } from '../mobile/MobileBottomSheet';
import { projectRoute, studioLabels } from '../navigation/projectRoute';
import { readQuickDraft } from '../production/quickDraft';
import { HumanChallengeField } from '../ui/HumanChallengeField';
import { Modal } from '../ui/Modal';
import { PolicyLinks } from '../ui/PolicyLinks';
import { Button, SegmentedTabs } from '../ui/Primitives';
import { RecoveryPanel } from '../ui/RecoveryPanel';
import './auth.css';
import './accountMotion.css';

const returnKey = 'gdai:return-to';
const remixKey = 'gdai:pending-remix-share';
const quickKey = 'gdai:quick-import';

function isStudio(value?: string | null): value is StudioKind {
  return !!value && Object.hasOwn(studioLabels, value);
}

function readSession(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function clearIntent(cancelQuick = false) {
  try {
    sessionStorage.removeItem(returnKey);
    sessionStorage.removeItem(remixKey);
    if (cancelQuick) sessionStorage.removeItem(quickKey);
  } catch {
    // The address bar still carries the current destination when storage is unavailable.
  }
}

function readRemix() {
  try {
    const share = JSON.parse(readSession(remixKey) || 'null');
    if (typeof share?.slug !== 'string' || !/^[\w-]+$/.test(share.slug)) return null;
    const passcode = typeof share.passcode === 'string' ? share.passcode : undefined;
    return { slug: String(share.slug), passcode };
  } catch {
    return null;
  }
}

function localDestination(raw: string | null) {
  if (!raw?.startsWith('/') || raw.startsWith('//') || /[\\\x00-\x1f\x7f]/.test(raw)) return null;
  try {
    const url = new URL(raw, location.origin);
    if (url.origin !== location.origin) return null;
    // The router adds the active deployment prefix. Validate again after URL normalization.
    const path = url.pathname.replace(/^\/v2(?=\/|$)/, '') || '/';
    if (path.startsWith('//') || /%2f|%5c/i.test(path)) return null;
    const route = parseLocation(path, '');
    if (route.page === 'auth' || (route.page === 'home' && path !== '/' && path !== '/index.html')) return null;
    const studio = url.searchParams.get('studio');
    if (route.page === 'home' && studio && !isStudio(studio)) return null;
    return { route, url, href: path + url.search + url.hash };
  } catch {
    return null;
  }
}

function authIntent(route: AppRoute) {
  const query = new URLSearchParams(location.search);
  // A protected page mounts the form in place. Its exact path takes precedence over stale session data.
  const inPlace = route.page !== 'auth' && route.page !== 'home';
  const explicit = localDestination(query.get('returnTo'));
  const remix = !inPlace && !explicit && route.page === 'auth' ? readRemix() : null;
  const studio = query.get('studio');
  const target = inPlace
    ? localDestination(location.pathname + location.search + location.hash)
    : explicit ?? localDestination(isStudio(studio) ? `/?studio=${studio}` : readSession(returnKey));
  const quick = target?.route.page === 'produce' && target.url.searchParams.get('quick');
  const draft = quick ? readQuickDraft() : null;
  const requestedCancel = localDestination(query.get('cancelTo'));
  const cancel = requestedCancel ?? target;
  const selectedStudio = target?.url.searchParams.get('studio');

  let back = '/';
  let backLabel = '返回首页';
  let detail = '';
  if (remix) {
    back = routeToPath({ page: 'share', slug: remix.slug });
    backLabel = '返回分享作品';
    detail = '登录后将复刻这份作品，并打开对应的创作工具。';
  } else if (draft) {
    back = '/?draft=' + encodeURIComponent(draft.id);
    backLabel = '返回原稿';
    detail = `登录后保存「${draft.brief.title || '未命名草稿'}」到我的作品。`;
  } else {
    if (cancel && ['discover', 'share', 'support', 'download', 'policy'].includes(cancel.route.page)) {
      back = cancel.href;
      backLabel = '返回上一页';
    } else if (cancel?.route.page === 'home' && !cancel.url.searchParams.has('invite') && !cancel.url.searchParams.has('studio')) {
      back = cancel.href;
    }
    if (target?.route.page === 'produce') detail = '登录后继续编辑这份作品。';
    if (target?.route.page === 'support') detail = '登录后可提交工单、查看进度和回复。';
    if (target?.route.page === 'home' && isStudio(selectedStudio)) detail = `登录后打开${studioLabels[selectedStudio]}。`;
  }
  return { inPlace, remix, target, back, backLabel, detail, quick };
}

function passwordStrength(password: string) {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return ['较弱', '较弱', '中等', '良好', '强'][score];
}

export function AuthPage({ mobile = false }: { mobile?: boolean }) {
  const { authConfig, setAuthenticatedUser } = useAuth();
  const { refreshProjects } = useProjects();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const { route, navigate } = useRouter();
  const intent = useMemo(() => authIntent(route), [route]);
  const allowRegistration = authConfig.allowRegistration !== false;
  const query = new URLSearchParams(location.search);
  const [inviteCode, setInviteCode] = useState(() => query.get('invite')?.trim() || '');
  const [tab, setTab] = useState<'login' | 'register'>(() => {
    const register = inviteCode || /\/(register|signup)(\/|$)/i.test(location.pathname) || query.get('mode') === 'register';
    return allowRegistration && register ? 'register' : 'login';
  });
  const registering = allowRegistration && tab === 'register';
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(() => readSession('moshu:auth-expired') === '1');
  const [submitting, setSubmitting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const challenge = useHumanChallenge(registering ? 'register' : 'login');
  const prefix = mobile ? 'm-auth' : 'auth';
  const userId = mobile ? 'm-auth-user' : 'auth-u';
  const confirmId = mobile ? 'm-auth-pw2' : 'auth-pw-confirm';
  const themeLabel = resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题';

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  useEffect(() => {
    try { sessionStorage.removeItem('moshu:auth-expired'); } catch {}
    const leave = () => clearIntent(Boolean(intent.quick));
    window.addEventListener('popstate', leave);
    return () => window.removeEventListener('popstate', leave);
  }, [intent]);

  function cancel() {
    clearIntent(Boolean(intent.quick));
    navigate(intent.back, { replace: true });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setExpired(false);
    if (registering && password !== confirmation) return setError('两次输入的密码不一致，请重新核对。');
    if (registering && !termsAccepted) return setError('请先阅读并同意使用条款。');
    if (!challenge.proof || challenge.loading) return setError(challenge.loadError || '请刷新验证题目后重试。');
    setSubmitting(true);
    setError('');
    const start = location.href;
    try {
      const result = registering
        ? await api.register({
            username: username.trim(),
            password,
            displayName: displayName.trim() || undefined,
            email: email.trim() || undefined,
            inviteCode: inviteCode.trim() || undefined,
            termsAccepted: true,
            legalVersions,
            humanChallenge: challenge.proof,
          })
        : await api.login(username.trim(), password, challenge.proof);
      setAuthenticatedUser(result.user, result.config);
    } catch (err) {
      setError((err as Error).message || '请核对账号信息后重试。');
      setSubmitting(false);
      void challenge.refresh();
      return;
    }
    if (location.href !== start) return;
    clearIntent();
    if (intent.inPlace) return;
    if (intent.remix) {
      try {
        const { project, studio } = await api.remixPublicShare(intent.remix.slug, intent.remix.passcode);
        void refreshProjects();
        if (location.href !== start) return;
        notify({ tone: 'success', title: `已复刻「${project.title}」` });
        const destination = isStudio(studio) ? { page: 'studio' as const, projectId: project.id, studio } : projectRoute(project);
        navigate(destination, { replace: true });
      } catch (err) {
        if (location.href !== start) return;
        notify({ tone: 'warning', title: '已登录，作品复刻失败', description: (err as Error).message });
        navigate(intent.back, { replace: true });
      }
      return;
    }
    navigate(intent.target?.href || '/', { replace: true });
  }

  return (
    <main className={`gd-auth ms-auth-main${mobile ? ' m-auth-wrap' : ''}`}>
      <header className="gd-auth-nav">
        <Button variant="ghost" onClick={cancel} disabled={submitting}>
          <ArrowLeft size={17} aria-hidden="true" /> {intent.backLabel}
        </Button>
        <a href={routeToPath({ page: 'support' })} target="_blank" rel="noopener">帮助中心</a>
        <Button size="icon" variant="ghost" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
          {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
      </header>
      <section className="gd-auth-content" aria-labelledby="gd-auth-title">
        <h1 id="gd-auth-title"><img src="/brand.svg" alt="" width={42} height={42} />果冻 AI</h1>
        {intent.detail && <p className="gd-auth-context">{intent.detail}</p>}
        {allowRegistration ? (
          <SegmentedTabs
            ariaLabel="登录或注册"
            value={tab}
            onChange={(next) => {
              if (submitting || next === tab) return;
              setTab(next);
              setTermsAccepted(false);
              setError('');
              setShowPassword(false);
              setConfirmation('');
              setPassword('');
            }}
            options={[{ value: 'login', label: '账号登录' }, { value: 'register', label: '注册账号' }]}
          />
        ) : <p className="gd-auth-context">目前暂停注册，请使用已有账号登录。</p>}
        <form className="gd-auth-form" data-view={tab} onSubmit={submit} aria-busy={submitting}>
          {expired && <div role="status">登录状态已过期，请重新登录。</div>}
          {error && <div id="auth-error-alert" ref={errorRef} tabIndex={-1} role="alert">{error}</div>}
          <div className="ms-field">
            <label className="ms-label" htmlFor={userId}>用户名</label>
            <input
              id={userId} className="ms-input" name="username" autoComplete="username" autoCapitalize="none"
              required minLength={registering ? 3 : undefined} maxLength={32}
              value={username} onChange={(event) => setUsername(event.target.value)}
              placeholder={registering ? '3 至 32 位，可用字母、数字、_ . -' : '输入用户名'}
              aria-describedby={error ? 'auth-error-alert' : undefined}
            />
          </div>
          <div className="ms-field">
            <div className="ms-label">
              <label htmlFor={`${prefix}-pw`}>密码</label>
              {registering ? (
                password && <span className="ms-hint">密码强度 {passwordStrength(password)}</span>
              ) : (
                <button type="button" disabled={submitting} onClick={() => setResetOpen(true)}>忘记密码？</button>
              )}
            </div>
            <div className="gd-auth-password">
              <input
                id={`${prefix}-pw`} className="ms-input" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete={registering ? 'new-password' : 'current-password'}
                required minLength={registering ? 6 : undefined} maxLength={128}
                value={password} onChange={(event) => setPassword(event.target.value)}
                placeholder={registering ? '6 至 128 位' : '输入密码'}
              />
              <button
                type="button" aria-label={showPassword ? '隐藏密码' : '显示密码'} aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {registering && (
            <>
              <div className="ms-field">
                <label className="ms-label" htmlFor={confirmId}>确认密码</label>
                <input
                  id={confirmId} className="ms-input" name="confirmPassword" type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password" required minLength={6} maxLength={128}
                  value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="再次输入密码"
                />
              </div>
              {(authConfig.requireInviteCode || query.get('invite')) && (
                <InviteField prefix={prefix} value={inviteCode} onChange={setInviteCode} required={authConfig.requireInviteCode} />
              )}
              <details className="gd-auth-extra">
                <summary>{!authConfig.requireInviteCode && !query.get('invite') ? '邀请码、昵称和邮箱（选填）' : '昵称和邮箱（选填）'}</summary>
                {!authConfig.requireInviteCode && !query.get('invite') && (
                  <InviteField prefix={prefix} value={inviteCode} onChange={setInviteCode} />
                )}
                <label className="ms-field">
                  <span className="ms-label">昵称</span>
                  <input
                    id={mobile ? 'm-auth-nick' : 'auth-name'} className="ms-input" autoComplete="nickname" name="displayName"
                    maxLength={40} value={displayName} onChange={(event) => setDisplayName(event.target.value)}
                  />
                </label>
                <label className="ms-field">
                  <span className="ms-label">联系邮箱</span>
                  <input
                    id={`${prefix}-email`} className="ms-input" type="email" name="email" autoComplete="email"
                    maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
              </details>
            </>
          )}
          <HumanChallengeField {...challenge} onAnswer={challenge.setAnswer} onRefresh={() => void challenge.refresh()} />
          {registering && <PolicyLinks registering accepted={termsAccepted} onAcceptedChange={setTermsAccepted} />}
          <Button type="submit" variant="primary" size="lg" disabled={submitting || challenge.loading || !challenge.question}>
            {submitting ? '请稍候…' : registering ? '注册并登录' : '登录'}
          </Button>
          {!registering && <PolicyLinks registering={false} />}
        </form>
      </section>
      {resetOpen && <PasswordReset mobile={mobile} initialName={username.trim()} close={() => setResetOpen(false)} />}
    </main>
  );
}

function InviteField({ prefix, value, onChange, required }: {
  prefix: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="ms-field">
      <span className="ms-label">邀请码{required ? '（必填）' : ''}</span>
      <input id={`${prefix}-invite`} className="ms-input" required={required} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function PasswordReset({ mobile, initialName, close }: { mobile: boolean; initialName: string; close: () => void }) {
  const [username, setUsername] = useState(initialName);
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const challenge = useHumanChallenge('password-reset');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !username.trim() || !challenge.proof) return;
    setBusy(true);
    setError('');
    try {
      const response = await api.requestPasswordReset({
        username: username.trim(),
        contact: contact.trim() || undefined,
        note: note.trim() || undefined,
        humanChallenge: challenge.proof,
      });
      setResult(response.message || '重置申请已提交，管理员核实后会协助你重置密码。');
    } catch (err) {
      setError((err as Error).message || '申请提交失败，请重试。');
      void challenge.refresh();
    } finally {
      setBusy(false);
    }
  }

  const content = result ? (
    <div className="gd-auth-form">
      <p role="status">{result}</p>
      <Button variant="primary" onClick={close}>返回登录</Button>
    </div>
  ) : (
    <>
      <RecoveryPanel />
      <form className="gd-auth-form" onSubmit={submit} aria-busy={busy}>
        <label className="ms-field">
          <span className="ms-label">用户名</span>
          <input id="fp-u" className="ms-input" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="ms-field">
          <span className="ms-label">联系方式（选填）</span>
          <input id="fp-c" className="ms-input" placeholder="邮箱、微信或手机号" value={contact} onChange={(e) => setContact(e.target.value)} />
        </label>
        <label className="ms-field">
          <span className="ms-label">补充说明（选填）</span>
          <textarea id="fp-n" className="ms-textarea" maxLength={240} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <HumanChallengeField
          id={mobile ? 'm-reset-human-challenge' : 'reset-human-challenge'}
          {...challenge} onAnswer={challenge.setAnswer} onRefresh={() => void challenge.refresh()}
        />
        {error && <div role="alert">{error}</div>}
        <Button type="submit" variant="primary" disabled={busy || !username.trim() || challenge.loading || !challenge.question}>
          {busy ? '提交中…' : '提交人工重置申请'}
        </Button>
      </form>
    </>
  );
  const title = '找回密码';
  return mobile ? (
    <MobileBottomSheet open onClose={close} title={title}>{content}</MobileBottomSheet>
  ) : (
    <Modal open onOpenChange={(open) => { if (!open) close(); }} title={title} description="管理员核实账号后会协助重置密码。">
      {content}
    </Modal>
  );
}
