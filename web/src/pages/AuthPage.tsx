import { RecoveryPanel } from '../ui/RecoveryPanel';
import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Moon, ShieldCheck, Sparkles, Layers, Code2, Mic, Sun, Workflow } from 'lucide-react';
import { api } from '../core/api';
import legalVersions from '../../../public/legal-versions.json';
import { useAuth, useProjects, useTheme, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { useHumanChallenge } from '../core/useHumanChallenge';
import type { StudioKind } from '../core/types';
import { Badge, Button, SegmentedTabs } from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { HumanChallengeField } from '../ui/HumanChallengeField';
import { PolicyLinks } from '../ui/PolicyLinks';
import { EqualizerBars } from '../ui/InteractiveFX';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';

const AUTH_DEMOS = [
  {
    id: 'code' as const,
    label: '网页 IDE',
    icon: <Code2 size={14} />,
    title: '在线网页编程 + 多端安全实时预览',
    desc: '支持分屏实时代码对比、一键排版、多设备预览与独立单页 HTML 导出。',
  },
  {
    id: 'image' as const,
    label: '图像暗房',
    icon: <Layers size={14} />,
    title: '智能遮罩重绘 · 胶片调色 · 海报排版',
    desc: '内置 6 套胶片滤镜、前后拉幕对比滑块、主色卡自动提取与宋瓷印章画框。',
  },
  {
    id: 'speech' as const,
    label: '配音台',
    icon: <Mic size={14} />,
    title: '多角色分轨导演台与可视化音频波形',
    desc: '比例化时间轴、导演情绪标记、即时试听、字幕导出与多轨音频混音。',
  },
  {
    id: 'workflow' as const,
    label: '工作流',
    icon: <Workflow size={14} />,
    title: '可视化节点连线画布 + 极简表单双模式',
    desc: '3 套内置商业管线预设、交互式连线、自动排版与云端持久化工作流库。',
  },
];

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'var(--border-strong)' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 25, label: '较弱', color: 'var(--danger)' };
  if (score === 2) return { score: 55, label: '中等', color: 'var(--warning)' };
  if (score === 3) return { score: 80, label: '良好', color: 'var(--brand)' };
  return { score: 100, label: '强安全', color: 'var(--success)' };
}

const VALID_STUDIOS = new Set<StudioKind>(['chat', 'image', 'speech', 'code', 'workflow', 'canvas', 'files']);

export function AuthPage() {
  const { authConfig, setAuthenticatedUser } = useAuth();
  const { refreshProjects } = useProjects();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const { route, navigate } = useRouter();
  const [inviteCode, setInviteCode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('invite')?.trim() || '';
    } catch {
      return '';
    }
  });
  const [tab, setTab] = useState<'login' | 'register'>(() => {
    try {
      const hasInvite = Boolean(new URLSearchParams(window.location.search).get('invite')?.trim());
      const isRegPath = /\/(register|signup)(\/|$)/i.test(window.location.pathname);
      return hasInvite || isRegPath ? 'register' : 'login';
    } catch {
      return 'login';
    }
  });
  const [demoId, setDemoId] = useState<'code' | 'image' | 'speech' | 'workflow'>('code');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOptionalInvite, setShowOptionalInvite] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotContact, setForgotContact] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotResult, setForgotResult] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const errorAlertRef = useRef<HTMLDivElement>(null);

  const allowReg = authConfig.allowRegistration !== false;
  const humanChallenge = useHumanChallenge(tab);
  const forgotHumanChallenge = useHumanChallenge('password-reset');

  useEffect(() => {
    if (!allowReg && tab === 'register') {
      setTab('login');
    }
  }, [allowReg, tab]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('moshu:auth-expired') === '1') {
        sessionStorage.removeItem('moshu:auth-expired');
        setSessionNotice('登录状态已过期或已在其他设备注销，请重新登录以继续创作。');
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (error && errorAlertRef.current) {
      errorAlertRef.current.focus();
    }
  }, [error]);

  const strength = passwordStrength(password);

  const navigateAfterAuth = async () => {
    // The creation page renders the requested project in place after sign-in.
    if (route.page === 'produce') {
      try {
        sessionStorage.removeItem('gdai:return-to');
        sessionStorage.removeItem('gdai:pending-remix-share');
      } catch {}
      return;
    }
    // 1. Complete any pending public share remix first
    let pendingRemixRaw = '';
    try {
      pendingRemixRaw = sessionStorage.getItem('gdai:pending-remix-share') || '';
      if (pendingRemixRaw) sessionStorage.removeItem('gdai:pending-remix-share');
    } catch {}
    if (pendingRemixRaw) {
      try {
        const parsed = JSON.parse(pendingRemixRaw) as { slug?: string; passcode?: string };
        if (parsed?.slug) {
          const res = await api.remixPublicShare(parsed.slug, parsed.passcode || undefined);
          await refreshProjects();
          const targetStudio: StudioKind =
            res.studio && VALID_STUDIOS.has(res.studio as StudioKind) ? (res.studio as StudioKind) : 'chat';
          notify({ tone: 'success', title: `已自动复刻「${res.project.title}」到你的空间` });
          navigate({ page: 'studio', projectId: res.project.id, studio: targetStudio }, { replace: true });
          return;
        }
      } catch (err) {
        notify({ tone: 'warning', title: '登录成功，但自动复刻分享作品失败', description: (err as Error).message });
      }
    }

    // 2. Return to the page/studio the user was working in before 401 expiry
    let returnTo = '';
    try {
      returnTo = sessionStorage.getItem('gdai:return-to') || '';
      if (returnTo) sessionStorage.removeItem('gdai:return-to');
    } catch {}
    if (returnTo && returnTo.startsWith('/') && !/^(\/v2)?\/(auth|login|signin|register|signup)(\/|$)/.test(returnTo)) {
      navigate(returnTo, { replace: true });
      return;
    }

    navigate({ page: 'home' }, { replace: true });
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (submitting) return;
    setError('');
    setSessionNotice('');
    if (tab === 'register' && password !== confirmPassword) {
      setError('两次输入的密码不一致，请重新核对');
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
      if (tab === 'login') {
        const res = await api.login(username.trim(), password, humanChallenge.proof);
        setAuthenticatedUser(res.user, res.config);
        notify({ tone: 'success', title: `欢迎回来，${res.user.displayName}` });
      } else {
        const res = await api.register({
          username: username.trim(),
          password,
          displayName: displayName.trim() || undefined,
          email: email.trim() || undefined,
          inviteCode: inviteCode.trim() || undefined,
          termsAccepted: true,
          legalVersions,
          humanChallenge: humanChallenge.proof,
        });
        setAuthenticatedUser(res.user, res.config);
        notify({ tone: 'success', title: `欢迎加入果冻AI，${res.user.displayName}` });
      }
      await navigateAfterAuth();
    } catch (err) {
      const msg = (err as Error)?.message || '认证失败，请核对账号信息后重试';
      setError(msg);
      void humanChallenge.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!forgotUsername.trim() || forgotBusy) return;
    if (!forgotHumanChallenge.proof) {
      notify({ tone: 'error', title: forgotHumanChallenge.loadError || '安全校验尚未就绪，请重试' });
      return;
    }
    setForgotBusy(true);
    setForgotResult('');
    try {
      const res = await api.requestPasswordReset({
        username: forgotUsername.trim(),
        contact: forgotContact.trim() || undefined,
        note: forgotNote.trim() || undefined,
        humanChallenge: forgotHumanChallenge.proof,
      });
      setForgotResult(res.message || '找回密码申请已提交，管理员核验后会协助你重置密码。');
      notify({ tone: 'success', title: '密码重置申请已提交' });
    } catch (err) {
      notify({ tone: 'error', title: '提交失败', description: (err as Error).message });
      void forgotHumanChallenge.refresh();
    } finally {
      setForgotBusy(false);
    }
  };

  return (
    <div
      className="ms-auth-split"
      style={{
        minHeight: '100dvh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
        background: 'var(--bg-canvas)',
      }}
    >
      {/* Editorial Interactive Brand Showcase */}
      <section
        aria-label="产品亮点"
        className="ms-arch-grid"
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: 'clamp(28px, 5vw, 56px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 28,
          background: 'var(--bg-aura), var(--bg-sidebar-glass)',
          backdropFilter: 'blur(20px) saturate(1.4)',
          borderInlineEnd: '1px solid var(--border-hairline)',
          isolation: 'isolate',
        }}
      >
        <div className="ms-hero-aurora" aria-hidden="true" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src="/brand.svg" width={36} height={36} alt="果冻AI Logo" />
            <div>
              <strong style={{ fontSize: '1.15rem', display: 'block' }}>果冻AI</strong>
              <span className="ms-hint">全能 AI 创作与工程协作工作台</span>
            </div>
          </div>
          <Button
            variant="secondary"
            size="icon"
            onClick={(e) => toggleTheme(e)}
            aria-label={resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}
          >
            {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </Button>
        </div>

        <div style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <InlineOrbAvatar
              size={96}
              elevated
              waiting={submitting}
              initialAction="wink"
              clickAction="sparkle"
              label="果冻AI 核心形象"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Badge tone="brand">果冻AI 核心引擎</Badge>
              <span className="ms-hint">全能多工坊云端创作伙伴，登录即可开启</span>
            </div>
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(1.75rem, 3.1vw, 2.5rem)',
              lineHeight: 1.2,
              letterSpacing: '-0.02em',
            }}
          >
            从灵感到成品，六大专业工坊无缝衔接。
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.94rem', lineHeight: 1.7 }}>
            专属云端创作空间，一站打通深度对话、图像暗房、多轨配音、实时网页编程、灵感白板与可视化节点工作流。
          </p>

          {/* Interactive Live 4-Studio Preview Deck */}
          <div className="ms-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, boxShadow: 'var(--shadow-sm)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {AUTH_DEMOS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`ms-chip ${demoId === d.id ? 'is-active' : ''}`}
                  aria-pressed={demoId === d.id}
                  onClick={() => setDemoId(d.id)}
                >
                  {d.icon} {d.label}
                </button>
              ))}
            </div>

            {(() => {
              const cur = AUTH_DEMOS.find((d) => d.id === demoId) || AUTH_DEMOS[0];
              return (
                <>
                  <div
                    style={{
                      height: 112,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-subtle)',
                      padding: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      overflow: 'hidden',
                    }}
                    aria-hidden="true"
                  >
                    {demoId === 'code' && (
                      <>
                        <div style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: '0.73rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
                          <div><span style={{ color: 'var(--brand)', fontWeight: 700 }}>&lt;section</span> class=&quot;porcelain&quot;&gt;</div>
                          <div style={{ paddingLeft: 12 }}>&lt;h1&gt;东方雅瓷作品集&lt;/h1&gt;</div>
                          <div style={{ paddingLeft: 12 }}>&lt;button&gt;一键预览&lt;/button&gt;</div>
                          <div><span style={{ color: 'var(--brand)', fontWeight: 700 }}>&lt;/section&gt;</span></div>
                        </div>
                        <div className="ms-card" style={{ width: 'min(144px, 44%)', minWidth: 0, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <Badge tone="brand">网页实时预览</Badge>
                          <div style={{ height: 8, width: '80%', borderRadius: 4, background: 'var(--ink-primary)', opacity: 0.78 }} />
                          <div style={{ height: 6, width: '60%', borderRadius: 4, background: 'var(--brand)', opacity: 0.45 }} />
                        </div>
                      </>
                    )}
                    {demoId === 'image' && (
                      <>
                        <div style={{ flex: 1, height: '100%', borderRadius: 8, background: 'linear-gradient(125deg, #0c6b53 0%, #39be99 48%, #d6b267 100%)', position: 'relative' }}>
                          <span style={{ position: 'absolute', insetBlock: 0, left: '50%', width: 2, background: '#fff' }} />
                          <span style={{ position: 'absolute', top: 8, left: 8, padding: '2px 7px', borderRadius: 99, background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: '0.68rem' }}>原图</span>
                          <span style={{ position: 'absolute', top: 8, right: 8, padding: '2px 7px', borderRadius: 99, background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: '0.68rem' }}>柯达暖胶</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <span className="ms-red-seal">果冻制</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {['#0C6B53', '#39BE99', '#D6B267'].map((c) => (
                              <span key={c} style={{ width: 14, height: 14, borderRadius: '50%', background: c }} />
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                    {demoId === 'speech' && (
                      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <EqualizerBars active />
                            <strong style={{ fontSize: '0.82rem' }}>主讲人 + 品牌旁白 · 双轨同步</strong>
                          </div>
                          <Badge tone="brand">00:48 · SRT + MP3</Badge>
                        </div>
                        <div className="ms-timeline-bar">
                          <div className="ms-timeline-seg" style={{ flex: 3 }}>主讲人 · 开场 18s</div>
                          <div className="ms-timeline-seg is-alt" style={{ flex: 2 }}>旁白 · 亮点 14s</div>
                          <div className="ms-timeline-seg" style={{ flex: 2 }}>收尾 16s</div>
                        </div>
                      </div>
                    )}
                    {demoId === 'workflow' && (
                      <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        {['模型底图', '灵感描述', '高清精绘', '成品输出'].map((n, i) => (
                          <React.Fragment key={n}>
                            <div className="ms-card" style={{ padding: '8px 10px', fontSize: '0.74rem', fontWeight: 700, borderColor: i === 2 ? 'var(--brand)' : undefined }}>
                              {n}
                            </div>
                            {i < 3 && <span style={{ flex: 1, height: 2, background: 'var(--brand)', opacity: 0.7 }} />}
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <strong style={{ fontSize: '0.92rem', display: 'block', marginBottom: 3 }}>{cur.title}</strong>
                    <span className="ms-hint">{cur.desc}</span>
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <span className="ms-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} style={{ color: 'var(--brand)' }} /> 服务端安全校验 · 项目删除后 30 天回收站
          </span>
          <Button variant="ghost" size="sm" onClick={() => navigate({ page: 'download' })}>
            下载 Android 客户端
          </Button>
        </div>
      </section>

      {/* Sign-In / Register Form (appears first on mobile viewports!) */}
      <main
        className="ms-auth-main"
        style={{
          padding: 'clamp(24px, 5vw, 56px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-aura), var(--bg-canvas)',
        }}
      >
        <div
          className="ms-card ms-card-pad"
          style={{
            width: 'min(440px, 100%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            borderRadius: 24,
            background: 'var(--bg-glass)',
            backdropFilter: 'blur(22px) saturate(1.45)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--card-sheen), var(--shadow-float)',
          }}
        >
          <div className="ms-mobile-auth-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img src="/brand.svg" width={30} height={30} alt="果冻AI Logo" />
              <strong style={{ fontSize: '1.04rem' }}>果冻AI</strong>
            </div>
            <Button
              variant="secondary"
              size="icon"
              onClick={(e) => toggleTheme(e)}
              aria-label={resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}
            >
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </Button>
          </div>
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.35rem', fontWeight: 800 }}>
              {tab === 'login' ? '登录你的果冻AI 空间' : '创建新创作者账号'}
            </h2>
            <p className="ms-hint" style={{ margin: 0 }}>
              {tab === 'login'
                ? '继续跨设备同步的云端项目、素材与工作流'
                : '注册即赠 500 初始创作积分与专属云端工作空间'}
            </p>
          </div>

          <SegmentedTabs
            ariaLabel="登录或注册模式"
            value={tab}
            onChange={(v) => {
              if (v === 'register' && !allowReg) return;
              setTab(v);
              setTermsAccepted(false);
              setError('');
            }}
            options={[
              { value: 'login', label: '账号登录' },
              { value: 'register', label: allowReg ? '注册账号' : '注册已关闭' },
            ]}
          />

          <form onSubmit={handleSubmit} aria-busy={submitting} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {sessionNotice && !error && (
              <div
                role="status"
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--warning-soft)',
                  color: 'var(--warning)',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                }}
              >
                {sessionNotice}
              </div>
            )}
            {error && (
              <div
                id="auth-error-alert"
                ref={errorAlertRef}
                tabIndex={-1}
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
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
              <label className="ms-label" htmlFor="auth-u">
                用户名
              </label>
              <input
                id="auth-u"
                className="ms-input"
                name="username"
                autoComplete="username"
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? 'auth-error-alert' : undefined}
                required
                minLength={3}
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={tab === 'register' ? '3–32 位字母、数字或下划线' : '输入用户名'}
              />
            </div>

            {tab === 'register' && (
              <>
                <div className="ms-field">
                  <label className="ms-label" htmlFor="auth-name">
                    显示昵称 <span className="ms-hint">选填</span>
                  </label>
                  <input
                    id="auth-name"
                    className="ms-input"
                    name="displayName"
                    maxLength={40}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="例如：清瓷创作者"
                  />
                </div>
                <div className="ms-field">
                  <label className="ms-label" htmlFor="auth-email">
                    联系邮箱 <span className="ms-hint">选填，便于工单与安全通知</span>
                  </label>
                  <input
                    id="auth-email"
                    className="ms-input"
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
              </>
            )}

            <div className="ms-field">
              <label className="ms-label" htmlFor="auth-pw">
                <span>登录密码</span>
                {tab === 'register' && strength.label ? (
                  <span style={{ fontSize: '0.76rem', color: strength.color }}>{strength.label}</span>
                ) : tab === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotUsername(username.trim());
                      setForgotResult('');
                      setForgotOpen(true);
                      void forgotHumanChallenge.refresh();
                    }}
                    style={{ fontSize: '0.78rem', color: 'var(--brand)', fontWeight: 600 }}
                  >
                    忘记密码？
                  </button>
                ) : null}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="auth-pw"
                  className="ms-input"
                  style={{ paddingInlineEnd: 46 }}
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                  aria-invalid={Boolean(error) || undefined}
                  aria-describedby={error ? 'auth-error-alert' : undefined}
                  required
                  minLength={6}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'register' ? '至少 6 位，推荐字母 + 数字组合' : '输入登录密码'}
                />
                <button
                  type="button"
                  aria-label={showPw ? '隐藏密码' : '显示密码'}
                  aria-pressed={showPw}
                  onClick={() => setShowPw((v) => !v)}
                  style={{
                    position: 'absolute',
                    insetInlineEnd: 6,
                    insetBlockStart: '50%',
                    transform: 'translateY(-50%)',
                    width: 34,
                    height: 34,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--ink-muted)',
                  }}
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {tab === 'register' && password.length > 0 && (
                <div className="ms-progress" style={{ height: 5 }}>
                  <div
                    className="ms-progress-fill"
                    style={{ width: `${strength.score}%`, background: strength.color }}
                  />
                </div>
              )}
            </div>

            {tab === 'register' && (
              <div className="ms-field">
                <label className="ms-label" htmlFor="auth-pw-confirm">
                  确认密码
                </label>
                <input
                  id="auth-pw-confirm"
                  className="ms-input"
                  type={showPw ? 'text' : 'password'}
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="请再次输入登录密码"
                />
              </div>
            )}

            {tab === 'register' && (authConfig.requireInviteCode || inviteCode || showOptionalInvite) ? (
              <div className="ms-field">
                <label className="ms-label" htmlFor="auth-invite">
                  注册邀请码 {authConfig.requireInviteCode ? '（必填）' : '（选填，可获额外积分）'}
                </label>
                <input
                  id="auth-invite"
                  className="ms-input"
                  required={authConfig.requireInviteCode}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="请输入邀请码"
                />
              </div>
            ) : tab === 'register' && !authConfig.requireInviteCode ? (
              <button
                type="button"
                className="ms-btn ms-btn-ghost ms-btn-sm"
                style={{ alignSelf: 'flex-start', paddingInline: 4 }}
                onClick={() => setShowOptionalInvite(true)}
              >
                我有邀请码（选填，可获额外积分）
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

            <Button type="submit" variant="primary" size="lg" disabled={submitting || humanChallenge.loading || !humanChallenge.question} style={{ marginTop: 4 }}>
              <Lock size={16} />
              {submitting
                ? tab === 'login'
                  ? '正在登录…'
                  : '正在开通空间…'
                : tab === 'login'
                  ? '立即登录工作台'
                  : '注册并开启创作'}
            </Button>

          </form>
        </div>
      </main>

      <Modal
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        title="申请重置登录密码"
        description="公测期间由管理员核验身份后协助重置密码，请留下账号名与常用联系方式"
      >
        <RecoveryPanel/>
        <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {forgotResult && (
            <div
              role="status"
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--brand-soft)',
                color: 'var(--brand)',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            >
              {forgotResult}
            </div>
          )}
          <div className="ms-field">
            <label className="ms-label" htmlFor="fp-u">登录用户名</label>
            <input
              id="fp-u"
              className="ms-input"
              required
              value={forgotUsername}
              onChange={(e) => setForgotUsername(e.target.value)}
              placeholder="请输入需要找回的用户名"
            />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="fp-c">联系方式（选填）</label>
            <input
              id="fp-c"
              className="ms-input"
              value={forgotContact}
              onChange={(e) => setForgotContact(e.target.value)}
              placeholder="邮箱、微信或手机号，方便管理员联系你"
            />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="fp-n">补充说明（选填）</label>
            <textarea
              id="fp-n"
              className="ms-textarea"
              maxLength={240}
              value={forgotNote}
              onChange={(e) => setForgotNote(e.target.value)}
              placeholder="例如：注册时间、常用设备或最近创建过的项目名称"
            />
          </div>
          <HumanChallengeField
            id="reset-human-challenge"
            question={forgotHumanChallenge.question}
            answer={forgotHumanChallenge.answer}
            loading={forgotHumanChallenge.loading}
            loadError={forgotHumanChallenge.loadError}
            onAnswer={forgotHumanChallenge.setAnswer}
            onRefresh={() => void forgotHumanChallenge.refresh()}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setForgotOpen(false)}>关闭</Button>
            <Button type="submit" variant="primary" disabled={!forgotUsername.trim() || forgotBusy || forgotHumanChallenge.loading || !forgotHumanChallenge.question}>
              {forgotBusy ? '提交中…' : '提交找回申请'}
            </Button>
          </div>
        </form>
      </Modal>

    </div>
  );
}
