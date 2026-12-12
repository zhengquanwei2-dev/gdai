import { RecoveryPanel } from '../ui/RecoveryPanel';
import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react';
import { api } from '../core/api';
import legalVersions from '../../../public/legal-versions.json';
import { useHumanChallenge } from '../core/useHumanChallenge';
import { useAuth, useTheme, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { Button } from '../ui/Primitives';
import { JellyMascotMark } from '../ui/JellyMascotMark';
import { MobileBottomSheet } from './MobileBottomSheet';
import { HumanChallengeField } from '../ui/HumanChallengeField';
import { PolicyLinks } from '../ui/PolicyLinks';
import { useMobileViewport } from './useMobileViewport';
import './mobile.css';

export function MobileAuthView() {
  useMobileViewport('auth');
  const { authConfig, setAuthenticatedUser } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const { route, navigate } = useRouter();

  const initialInvite = (() => {
    try {
      return new URLSearchParams(window.location.search).get('invite')?.trim() || '';
    } catch {
      return '';
    }
  })();

  const allowReg = authConfig.allowRegistration !== false;
  const [tab, setTab] = useState<'login' | 'register'>(() => {
    if (!allowReg) return 'login';
    if (initialInvite || /^\/(?:register|signup)(?:\/|$)/i.test(window.location.pathname)) return 'register';
    return 'login';
  });

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [inviteCode, setInviteCode] = useState(initialInvite);
  const [showInvite, setShowInvite] = useState(Boolean(initialInvite));
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotUser, setForgotUser] = useState('');
  const [forgotContact, setForgotContact] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotDone, setForgotDone] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const humanChallenge = useHumanChallenge(tab);
  const forgotHumanChallenge = useHumanChallenge('password-reset');

  useEffect(() => {
    if (!allowReg && tab === 'register') setTab('login');
  }, [allowReg, tab]);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (submitting) return;
    setError('');
    if (tab === 'register' && password !== confirmPw) {
      setError('两次输入的密码不一致，请核对后再试');
      return;
    }
    if (!humanChallenge.proof) {
      setError(humanChallenge.loadError || '安全校验尚未就绪，请重试');
      return;
    }
    if (tab === 'register' && !termsAccepted) {
      setError('请先阅读并同意使用条款');
      return;
    }
    setSubmitting(true);
    try {
      const res =
        tab === 'login'
          ? await api.login(username.trim(), password, humanChallenge.proof)
          : await api.register({
              username: username.trim(),
              password,
              displayName: displayName.trim() || undefined,
              inviteCode: inviteCode.trim() || undefined,
              termsAccepted: true,
              legalVersions,
              humanChallenge: humanChallenge.proof,
            });
      await setAuthenticatedUser(res.user);
      notify({ tone: 'success', title: tab === 'login' ? '欢迎回来！' : '注册成功，已赠送初始体验积分' });

      if (route.page === 'produce') {
        try {
          sessionStorage.removeItem('gdai:return-to');
          sessionStorage.removeItem('gdai:pending-remix-share');
        } catch {}
        return;
      }
      try {
        const pendingRemix = sessionStorage.getItem('gdai:pending-remix-share');
        if (pendingRemix) {
          sessionStorage.removeItem('gdai:pending-remix-share');
          const { slug, passcode } = JSON.parse(pendingRemix) as { slug: string; passcode?: string };
          const remixed = await api.remixPublicShare(slug, passcode);
          navigate({ page: 'studio', projectId: remixed.project.id, studio: 'chat' }, { replace: true });
          return;
        }
        const returnTo = sessionStorage.getItem('gdai:return-to');
        if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('/auth')) {
          sessionStorage.removeItem('gdai:return-to');
          navigate(returnTo, { replace: true });
          return;
        }
      } catch {}

      navigate({ page: 'home' }, { replace: true });
    } catch (err) {
      setError((err as Error).message || '操作未能完成，请重试');
      void humanChallenge.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!forgotUser.trim() || forgotBusy) return;
    if (!forgotHumanChallenge.proof) {
      notify({ tone: 'error', title: forgotHumanChallenge.loadError || '安全校验尚未就绪，请重试' });
      return;
    }
    setForgotBusy(true);
    try {
      const res = await api.requestPasswordReset({
        username: forgotUser.trim(),
        contact: forgotContact.trim() || undefined,
        humanChallenge: forgotHumanChallenge.proof,
      });
      setForgotDone(res.message || '重置申请已提交，管理员核实后会为你处理。');
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
      void forgotHumanChallenge.refresh();
    } finally {
      setForgotBusy(false);
    }
  };

  return (
    <main className="m-auth-wrap">
      <div className="m-auth-theme-btn">
        <button
          type="button"
          className="m-icon-btn"
          aria-label={resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}
          onClick={(e) => toggleTheme(e)}
        >
          {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
        <JellyMascotMark size={64} mood="happy" />
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 850, letterSpacing: '-0.025em' }}>果冻AI</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            随时随地对话、画图与配音
          </p>
        </div>
      </div>

      <div className="m-card-hero" style={{ width: 'min(400px, 100%)', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          role="tablist"
          aria-label="登录或注册"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, padding: 4, borderRadius: 999, background: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            onClick={() => { setTab('login'); setTermsAccepted(false); setError(''); }}
            style={{
              minHeight: 38,
              borderRadius: 999,
              fontSize: '0.9rem',
              fontWeight: 700,
              background: tab === 'login' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'login' ? 'var(--brand)' : 'var(--ink-secondary)',
              boxShadow: tab === 'login' ? 'var(--shadow-xs)' : 'none',
            }}
          >
            账号登录
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            disabled={!allowReg}
            onClick={() => { if (allowReg) { setTab('register'); setTermsAccepted(false); setError(''); } }}
            style={{
              minHeight: 38,
              borderRadius: 999,
              fontSize: '0.9rem',
              fontWeight: 700,
              background: tab === 'register' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'register' ? 'var(--brand)' : 'var(--ink-secondary)',
              boxShadow: tab === 'register' ? 'var(--shadow-xs)' : 'none',
              opacity: allowReg ? 1 : 0.5,
            }}
          >
            {allowReg ? '注册账号' : '暂停注册'}
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--danger-soft)',
                color: 'var(--danger)',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          <div className="ms-field">
            <label className="ms-label" htmlFor="m-auth-user">账号 / 用户名</label>
            <input
              id="m-auth-user"
              className="ms-input"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="输入用户名"
              style={{ minBlockSize: 44, fontSize: '16px' }}
            />
          </div>

          {tab === 'register' && (
            <div className="ms-field">
              <label className="ms-label" htmlFor="m-auth-nick">昵称（选填）</label>
              <input
                id="m-auth-nick"
                className="ms-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：林青"
                style={{ minBlockSize: 44, fontSize: '16px' }}
              />
            </div>
          )}

          <div className="ms-field">
            <label className="ms-label" htmlFor="m-auth-pw">
              <span>登录密码</span>
              {tab === 'login' && (
                <button
                  type="button"
                  onClick={() => { setForgotUser(username); setForgotDone(''); setForgotOpen(true); void forgotHumanChallenge.refresh(); }}
                  style={{ fontSize: '0.8rem', color: 'var(--brand)', fontWeight: 600 }}
                >
                  忘记密码？
                </button>
              )}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="m-auth-pw"
                className="ms-input"
                type={showPw ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位密码"
                style={{ minBlockSize: 44, paddingInlineEnd: 46, fontSize: '16px' }}
              />
              <button
                type="button"
                aria-label={showPw ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPw((v) => !v)}
                style={{
                  position: 'absolute',
                  right: 6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 36,
                  height: 36,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--ink-muted)',
                }}
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {tab === 'register' && (
            <div className="ms-field">
              <label className="ms-label" htmlFor="m-auth-pw2">确认密码</label>
              <input
                id="m-auth-pw2"
                className="ms-input"
                type={showPw ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="请再次输入密码"
                style={{ minBlockSize: 44, fontSize: '16px' }}
              />
            </div>
          )}

          {tab === 'register' && (authConfig.requireInviteCode || showInvite) ? (
            <div className="ms-field">
              <label className="ms-label" htmlFor="m-auth-invite">
                邀请码 {authConfig.requireInviteCode ? '（必填）' : '（选填）'}
              </label>
              <input
                id="m-auth-invite"
                className="ms-input"
                required={authConfig.requireInviteCode}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="请输入邀请码"
                style={{ minBlockSize: 44, fontSize: '16px' }}
              />
            </div>
          ) : tab === 'register' ? (
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              style={{ alignSelf: 'flex-start', fontSize: '0.82rem', color: 'var(--brand)', fontWeight: 600 }}
            >
              我有邀请码（选填）
            </button>
          ) : null}

          <HumanChallengeField
            question={humanChallenge.question}
            answer={humanChallenge.answer}
            loading={humanChallenge.loading}
            loadError={humanChallenge.loadError}
            onAnswer={humanChallenge.setAnswer}
            onRefresh={() => void humanChallenge.refresh()}
          />
          <PolicyLinks
            registering={tab === 'register'}
            accepted={termsAccepted}
            onAcceptedChange={setTermsAccepted}
          />

          <Button type="submit" variant="primary" size="lg" disabled={submitting || humanChallenge.loading || !humanChallenge.question} style={{ width: '100%', borderRadius: 999, marginTop: 4 }}>
            <Lock size={16} />
            {submitting ? '请稍候…' : tab === 'login' ? '立即进入果冻AI' : '注册并开始体验'}
          </Button>
        </form>
      </div>

      <MobileBottomSheet open={forgotOpen} onClose={() => setForgotOpen(false)} title="申请重置密码">
        <RecoveryPanel/>
        {forgotDone ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, color: 'var(--ink-primary)' }}>{forgotDone}</p>
            <Button variant="primary" size="lg" style={{ borderRadius: 999 }} onClick={() => setForgotOpen(false)}>
              我知道了
            </Button>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
              提交你的账号与联系方式，管理员核实后会尽快为你重置临时密码。
            </p>
            <input
              className="ms-input"
              required
              value={forgotUser}
              onChange={(e) => setForgotUser(e.target.value)}
              placeholder="输入需要找回的用户名"
              style={{ minBlockSize: 44 }}
            />
            <input
              className="ms-input"
              value={forgotContact}
              onChange={(e) => setForgotContact(e.target.value)}
              placeholder="你的微信或邮箱（方便联系你）"
              style={{ minBlockSize: 44 }}
            />
            <HumanChallengeField
              id="m-reset-human-challenge"
              question={forgotHumanChallenge.question}
              answer={forgotHumanChallenge.answer}
              loading={forgotHumanChallenge.loading}
              loadError={forgotHumanChallenge.loadError}
              onAnswer={forgotHumanChallenge.setAnswer}
              onRefresh={() => void forgotHumanChallenge.refresh()}
            />
            <Button type="submit" variant="primary" size="lg" disabled={forgotBusy || forgotHumanChallenge.loading || !forgotHumanChallenge.question} style={{ borderRadius: 999 }}>
              {forgotBusy ? '提交中…' : '提交重置申请'}
            </Button>
          </form>
        )}
      </MobileBottomSheet>

    </main>
  );
}
