import { RecoveryPanel } from '../ui/RecoveryPanel';
import React, { useEffect, useState } from 'react';
import {
  Check,
  Compass,
  Cpu,
  KeyRound,
  Laptop,
  Lock,
  Palette,
  Save,
  Shield,
  Sliders,
  Sparkles,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { api } from '../core/api';
import { PolicyLinks } from '../ui/PolicyLinks';
import { type AccentPalette, useAuth, useBilling, useTheme, useToast } from '../core/store';
import { useI18n } from '../core/i18n';
import { useRouter } from '../core/router';
import { parseReadableDevice } from '../core/uaParser';
import type { ByokResponse, ByokRole, LocaleCode, SessionItem, ThemeMode } from '../core/types';
import {
  Badge,
  Button,
  SegmentedTabs,
  Switch,
  formatShortDateTime,
} from '../ui/Primitives';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { CloverStarLoader } from '../ui/CloverStarLoader';
import { orbPlay, orbSetMouth, orbStartWaiting, orbWhisper } from '../orb/orbBridge';
import { useOrbPrefs, type OrbActivityLevel } from '../orb/orbPrefs';
import type { OrbActionId, OrbMouthStyle } from '../orb/orbTypes';

const ACCENT_OPTIONS: Array<{ id: AccentPalette; name: string; swatch: string; desc: string }> = [
  { id: 'celadon', name: '宋瓷青绿', swatch: '#0c6b53', desc: '默认东方雅瓷' },
  { id: 'indigo', name: '靛蓝远山', swatch: '#1d4ed8', desc: '理性工程蓝' },
  { id: 'amber', name: '琥珀赤金', swatch: '#9a4a09', desc: '温润典藏金' },
  { id: 'plum', name: '紫檀墨梅', swatch: '#6d28d9', desc: '创意灵感紫' },
  { id: 'cinnabar', name: '朱砂印泥', swatch: '#be123c', desc: '篆刻印章红' },
];

const AVATAR_PRESETS = [
  { id: 'celadon', label: '青瓷', bg: '#0c6b53', glyph: '瓷' },
  { id: 'ink', label: '墨竹', bg: '#1e293b', glyph: '墨' },
  { id: 'amber', label: '赤金', bg: '#9a4a09', glyph: '金' },
  { id: 'indigo', label: '远山', bg: '#1d4ed8', glyph: '山' },
  { id: 'cinnabar', label: '印泥', bg: '#be123c', glyph: '印' },
  { id: 'plum', label: '梅影', bg: '#6d28d9', glyph: '梅' },
];

function makeAvatarDataUri(bg: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="${bg}"/><text x="40" y="51" text-anchor="middle" font-size="34" font-weight="700" fill="#ffffff" font-family="serif">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function SettingsPage({
  section,
  onReplayOnboarding,
}: {
  section: string;
  onReplayOnboarding: () => void;
}) {
  const { user, refreshAll, refreshBootstrap } = useAuth();
  const { billing } = useBilling();
  const {
    theme,
    accent,
    fontScale,
    motionPref,
    soundEnabled,
    setTheme,
    setAccent,
    setFontScale,
    setMotionPref,
    setSoundEnabled,
  } = useTheme();
  const { locale, setLocale } = useI18n();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [orbPrefs, setOrbPrefs] = useOrbPrefs();
  const [loaderPreviewSize, setLoaderPreviewSize] = useState<'sm' | 'md' | 'lg'>('lg');

  const validTab = ['account', 'appearance', 'byok', 'security'].includes(section) ? section : 'account';
  const [tab, setTab] = useState<'account' | 'appearance' | 'byok' | 'security'>(validTab as 'account' | 'appearance' | 'byok' | 'security');

  // Personal BYOK state
  const [byokMeta, setByokMeta] = useState<ByokResponse | null>(null);
  const [byokDraft, setByokDraft] = useState<Record<ByokRole, { enabled: boolean; baseUrl: string; model: string; apiKey: string; hasKey: boolean }>>({
    chat: { enabled: false, baseUrl: '', model: '', apiKey: '', hasKey: false },
    coding: { enabled: false, baseUrl: '', model: '', apiKey: '', hasKey: false },
    image: { enabled: false, baseUrl: '', model: '', apiKey: '', hasKey: false },
    speech: { enabled: false, baseUrl: '', model: '', apiKey: '', hasKey: false },
    comfy: { enabled: false, baseUrl: '', model: '', apiKey: '', hasKey: false },
  });
  const [savingByokRole, setSavingByokRole] = useState<string>('');
  const [testingByokRole, setTestingByokRole] = useState<string>('');
  const [pendingClearByok, setPendingClearByok] = useState<{ role: ByokRole; title: string } | null>(null);
  const [pendingRevokeSession, setPendingRevokeSession] = useState<SessionItem | null>(null);

  // Profile state
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Re-sync profile fields whenever user data refreshes
  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || '');
    setEmail(user.email || '');
    setBio(user.bio || '');
    setAvatarUrl(user.avatarUrl || '');
  }, [user?.id, user?.displayName, user?.email, user?.bio, user?.avatarUrl]);

  // Password state
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  // Active sessions
  const [sessions, setSessions] = useState<SessionItem[]>([]);

  useEffect(() => {
    setTab((['account', 'appearance', 'byok', 'security'].includes(section) ? section : 'account') as 'account' | 'appearance' | 'byok' | 'security');
  }, [section]);

  useEffect(() => {
    if (tab === 'security') {
      api
        .listMySessions()
        .then((res) => setSessions(res.sessions || []))
        .catch(() => {});
    } else if (tab === 'byok') {
      api
        .getByok()
        .then((res) => {
          setByokMeta(res);
          setByokDraft({
            chat: { ...res.config.chat, apiKey: '' },
            coding: { ...res.config.coding, apiKey: '' },
            image: { ...res.config.image, apiKey: '' },
            speech: { ...res.config.speech, apiKey: '' },
            comfy: { ...res.config.comfy, apiKey: '' },
          });
        })
        .catch(() => {});
    }
  }, [tab]);

  const handleSaveProfile = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile({ displayName, email, bio, avatarUrl });
      await refreshAll();
      notify({ tone: 'success', title: '个人资料已更新' });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePw = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (newPw !== confirmPw) {
      notify({ tone: 'error', title: '两次输入的新密码不一致，请重新核对' });
      return;
    }
    setChangingPw(true);
    try {
      await api.changePassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      setConfirmPw('');
      notify({ tone: 'success', title: '登录密码已修改，其他设备会话已自动下线' });
      const s = await api.listMySessions();
      setSessions(s.sessions || []);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setChangingPw(false);
    }
  };

  const syncAppearance = async (patch: { theme?: ThemeMode; locale?: LocaleCode; fontScale?: 'normal' | 'large'; reducedMotion?: 'system' | 'reduced' | 'normal' }) => {
    if (patch.theme) setTheme(patch.theme);
    if (patch.locale) setLocale(patch.locale);
    if (patch.fontScale) setFontScale(patch.fontScale);
    if (patch.reducedMotion) setMotionPref(patch.reducedMotion);
    // ThemeProvider already dispatches moshu:pref-change (debounced cloud save) for theme/fontScale/reducedMotion;
    // only persist locale directly here to avoid duplicate PUT /api/me/preferences requests.
    if (patch.locale) {
      try {
        await api.savePreferences({ locale: patch.locale });
      } catch {}
    }
  };

  return (
    <div className="ms-page">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          {tab !== 'appearance' && (
            <InlineOrbAvatar size={68} elevated initialAction="wink" clickAction="sparkle" openQuickChat label="偏好设置 AI 助手" />
          )}
          <div>
            <h1>个人偏好与账号安全</h1>
            <p>管理你的个人资料、设备会话、深浅主题、适老字体与多语言偏好，跨 PC 与移动端云端同步。</p>
          </div>
        </div>
        {user?.role === 'admin' && (
          <Button variant="secondary" onClick={() => navigate({ page: 'admin', section: 'models' })}>
            <Sliders size={15} /> 前往管理员模型集群设置
          </Button>
        )}
      </div>

      <SegmentedTabs
        ariaLabel="设置分区"
        value={tab}
        onChange={(v) => {
          setTab(v);
          navigate({ page: 'settings', section: v }, { replace: true });
        }}
        options={[
          { value: 'account', label: '个人资料', icon: <UserIcon size={14} /> },
          { value: 'appearance', label: '外观与无障碍', icon: <Palette size={14} /> },
          { value: 'byok', label: 'AI 接口与模型', icon: <KeyRound size={14} /> },
          { value: 'security', label: '安全与设备', icon: <Shield size={14} /> },
        ]}
      />

      {tab === 'account' && (
        <div className="ms-settings-split">
          <form onSubmit={handleSaveProfile} className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span className="ms-avatar" style={{ inlineSize: 56, blockSize: 56, fontSize: '1.25rem' }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (displayName || user?.username || 'U').slice(0, 1).toUpperCase()
                )}
              </span>
              <div>
                <strong style={{ fontSize: '1.05rem' }}>{displayName || user?.displayName}</strong>
                <div className="ms-hint">@{user?.username} · {user?.role === 'admin' ? '超级管理员' : '创作者成员'}</div>
              </div>
            </div>

            <div className="ms-field">
              <span className="ms-label">东方印章头像预设</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {AVATAR_PRESETS.map((av) => {
                  const uri = makeAvatarDataUri(av.bg, av.glyph);
                  const active = avatarUrl === uri;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      className={`ms-chip ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      style={{
                        border: active ? '2px solid var(--brand)' : '2px solid transparent',
                        boxShadow: active ? '0 0 0 2px var(--brand-soft)' : undefined,
                      }}
                      onClick={() => setAvatarUrl(uri)}
                    >
                      <span
                        aria-hidden="true"
                        style={{ width: 14, height: 14, borderRadius: '50%', background: av.bg, display: 'inline-block' }}
                      />
                      {av.label}
                    </button>
                  );
                })}
                {avatarUrl && (
                  <button type="button" className="ms-chip" onClick={() => setAvatarUrl('')}>
                    恢复首字
                  </button>
                )}
              </div>
            </div>

            <div className="ms-field">
              <label className="ms-label" htmlFor="st-dn">显示昵称</label>
              <input id="st-dn" className="ms-input" required maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="st-em">联系邮箱</label>
              <input id="st-em" className="ms-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="st-bio">个人简介</label>
              <textarea id="st-bio" className="ms-textarea" maxLength={240} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="介绍你的创作领域…" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="primary" disabled={savingProfile}>
                <Save size={15} /> {savingProfile ? '保存中…' : '保存资料'}
              </Button>
            </div>
          </form>

          <RecoveryPanel bind/>
          {/* Live Executive Creator ID Card */}
          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Badge tone="brand">创作者名片实时预览</Badge>
              <Badge tone="neutral">{billing?.plan.name || '标准方案'}</Badge>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span className="ms-avatar" style={{ inlineSize: 60, blockSize: 60, fontSize: '1.35rem' }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (displayName || user?.username || 'U').slice(0, 1).toUpperCase()
                )}
              </span>
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: '1.12rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {displayName || user?.displayName || '创作者'}
                </strong>
                <span className="ms-hint">
                  @{user?.username} · {user?.role === 'admin' ? '超级管理员' : '创作者成员'}
                </span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
              {bio.trim() || '在果冻AI 探索对话、网页编程、图像暗房、配音与节点工作流。'}
            </p>
            <div
              className="ms-card"
              style={{
                padding: '10px 12px',
                background: 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                fontSize: '0.82rem',
                color: 'var(--ink-muted)',
              }}
            >
              {email.trim() && <span>联系邮箱：{email.trim()}</span>}
              <span>资料保存后将同步展示在模板市场与公开分享页的作者署名处。</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'appearance' && (
        <div className="ms-settings-split">
          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="ms-field">
              <span className="ms-label">主题风格（瓷釉浅色 / 曜石深色）</span>
              <SegmentedTabs
                ariaLabel="选择主题风格"
                value={theme}
                onChange={(v) => syncAppearance({ theme: v })}
                options={[
                  { value: 'light', label: '瓷釉浅色' },
                  { value: 'dark', label: '曜石深色' },
                  { value: 'system', label: '跟随系统' },
                ]}
              />
            </div>

            <div className="ms-field">
              <span className="ms-label">东方品牌强调色（5 套 WCAG AA 高对比色板）</span>
              <div className="ms-accent-grid">
                {ACCENT_OPTIONS.map((opt) => {
                  const active = accent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`ms-accent-card ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => {
                        setAccent(opt.id);
                        notify({ tone: 'info', title: `已切换为「${opt.name}」色系` });
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: opt.swatch,
                          display: 'grid',
                          placeItems: 'center',
                          color: '#fff',
                          flexShrink: 0,
                        }}
                      >
                        {active && <Check size={13} />}
                      </span>
                      <span style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: '0.84rem' }}>{opt.name}</strong>
                        <small className="ms-hint" style={{ fontSize: '0.72rem' }}>{opt.desc}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ms-field">
              <label className="ms-label" htmlFor="st-lang">界面语言</label>
              <select
                id="st-lang"
                className="ms-select"
                style={{ maxWidth: 260 }}
                value={locale}
                onChange={(e) => syncAppearance({ locale: e.target.value as LocaleCode })}
              >
                <option value="zh-CN">简体中文（完整）</option>
                <option value="en-US">English (US) · 导航栏</option>
                <option value="ja-JP">日本語 · 导航栏</option>
              </select>
            </div>

            <Switch
              label="适老 / 大字阅读模式（118% 字号放大）"
              description="在桌面端与移动端同步放大正文与控件字号，提升长时间阅读舒适度。"
              checked={fontScale === 'large'}
              onCheckedChange={(v) => syncAppearance({ fontScale: v ? 'large' : 'normal' })}
            />

            <Switch
              label="减弱界面动效"
              description="关闭过渡与非必要动画效果，适配 prefers-reduced-motion 偏好。"
              checked={motionPref === 'reduced'}
              onCheckedChange={(v) => syncAppearance({ reducedMotion: v ? 'reduced' : 'system' })}
            />

            <Switch
              label="陶瓷微音效反馈"
              description="切换主题、色板与完成创作里程碑时触发柔和的微音反馈。"
              checked={soundEnabled}
              onCheckedChange={(v) => setSoundEnabled(v)}
            />

            <div style={{ paddingTop: 12, borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ fontSize: '0.9rem' }}>新手双轨引导</strong>
                <div className="ms-hint">重新体验 30 秒速览与 5 步聚光灯零额度演练</div>
              </div>
              <Button variant="secondary" onClick={onReplayOnboarding}>
                <Compass size={15} /> 重新打开新手引导
              </Button>
            </div>
          </div>

          {/* Live Brand & Theme Preview Stage */}
          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Badge tone="brand">
                <Sparkles size={12} /> 视觉主题实时预览
              </Badge>
              <span className="ms-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Volume2 size={13} /> {soundEnabled ? '音效已开启' : '静音模式'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <InlineOrbAvatar size={88} elevated initialAction="sparkle" clickAction="celebrate" label="主题预览 AI 形象" />
              <div>
                <strong style={{ fontSize: '0.96rem', display: 'block' }}>
                  {ACCENT_OPTIONS.find((a) => a.id === accent)?.name || '宋瓷青绿'}
                </strong>
                <span className="ms-hint">按钮、焦点环、标签与图表自动联动</span>
              </div>
            </div>
            <div className="ms-card" style={{ padding: 12, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Button size="sm" variant="primary" onClick={() => notify({ tone: 'success', title: '当前色板对比度通过 WCAG AA 校验' })}>
                  主操作按钮
                </Button>
                <Button size="sm" variant="secondary" onClick={() => notify({ tone: 'info', title: '次级操作按钮样式预览' })}>
                  次级按钮
                </Button>
                <Badge tone="brand">品牌标签</Badge>
              </div>
              <div className="ms-progress">
                <span style={{ width: '74%' }} />
              </div>
            </div>

            {/* OrbAvatar Expression & Personalization Studio */}
            <div className="ms-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: '0.88rem' }}>AI 形象个性与表情试演</strong>
                <span className="ms-hint" style={{ fontSize: '0.75rem' }}>实时同步全站</span>
              </div>

              <div className="ms-field">
                <span className="ms-hint" style={{ fontSize: '0.76rem' }}>嘴型风格</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['minimal', '极简微弧'],
                      ['cute', '灵动可爱'],
                      ['wave', '声波律动'],
                      ['none', '纯净无嘴'],
                    ] as Array<[OrbMouthStyle, string]>
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      className={`ms-chip ${orbPrefs.mouth === m ? 'is-active' : ''}`}
                      aria-pressed={orbPrefs.mouth === m}
                      onClick={() => {
                        setOrbPrefs({ mouth: m });
                        orbSetMouth(m);
                        orbPlay('wink');
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ms-field">
                <span className="ms-hint" style={{ fontSize: '0.76rem' }}>主动表情活跃度</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['lively', '灵动'],
                      ['calm', '克制'],
                      ['quiet', '安静'],
                    ] as Array<[OrbActivityLevel, string]>
                  ).map(([lvl, label]) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`ms-chip ${orbPrefs.activity === lvl ? 'is-active' : ''}`}
                      aria-pressed={orbPrefs.activity === lvl}
                      onClick={() => {
                        setOrbPrefs({ activity: lvl });
                        orbPlay(lvl === 'lively' ? 'bounce' : lvl === 'calm' ? 'affirm' : 'bow');
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <Switch
                label="轻量微语短句提示"
                description="在连点彩蛋、唤醒或任务里程碑时浮现 2 秒短句，不常驻不遮挡。"
                checked={orbPrefs.whispers}
                onCheckedChange={(v) => setOrbPrefs({ whispers: v })}
              />

              <div className="ms-field">
                <span className="ms-hint" style={{ fontSize: '0.76rem' }}>一键试演星瓣果冻标志动效</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['paint', '挥毫绘画', '挥毫作画中～'],
                      ['code', '专注编程', '全速写代码中…'],
                      ['mail', '飞鸽发信', '消息已飞出！'],
                      ['notify', '铃铛提醒', '叮咚，有新提醒～'],
                      ['search', '放大检索', '仔细找一找…'],
                      ['upload', '云端传输', '极速同步云端！'],
                      ['wink', '俏皮眨眼', '嗨～'],
                      ['sparkle', '灵光一闪', '有新灵感！'],
                      ['magic', '时空跃迁', '星环启动！'],
                      ['music', '律动派对', '跟着节奏～'],
                      ['cool', '墨镜大佬', '稳稳拿捏'],
                      ['celebrate', '烟花盛典', '太棒啦！'],
                      ['love', '心动比心', '灵感满满'],
                      ['laugh', '捧腹大笑', '哈哈哈～'],
                      ['curious', '歪头疑惑', '嗯？这是什么'],
                      ['shy', '害羞躲闪', '别老看我 ///'],
                      ['sneeze', '打个喷嚏', '阿嚏！'],
                      ['waiting-bloom', '繁花推演', '推演中…'],
                    ] as Array<[OrbActionId, string, string]>
                  ).map(([act, label, note]) => (
                    <button
                      key={act}
                      type="button"
                      className="ms-chip"
                      onClick={() => {
                        if (act === 'waiting-bloom') orbStartWaiting('bloom');
                        else orbPlay(act);
                        orbWhisper(note, 1800);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ms-field">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="ms-hint" style={{ fontSize: '0.76rem' }}>星瓣跃动加载动效预览（轻点触发翻滚彩蛋）</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {([['sm', '小'], ['md', '中'], ['lg', '大']] as Array<['sm' | 'md' | 'lg', string]>).map(([sz, txt]) => (
                      <button
                        key={sz}
                        type="button"
                        className={`ms-chip ${loaderPreviewSize === sz ? 'is-active' : ''}`}
                        onClick={() => setLoaderPreviewSize(sz)}
                        aria-pressed={loaderPreviewSize === sz}
                      >
                        {txt}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  className="ms-card"
                  style={{
                    padding: '22px 16px',
                    background: 'var(--bg-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 164,
                  }}
                >
                  <CloverStarLoader size={loaderPreviewSize} scene="image" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'byok' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="ms-card ms-card-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={17} style={{ color: 'var(--brand)' }} />
                <strong style={{ fontSize: '1.02rem' }}>个人自带模型接口（加密安全托管）</strong>
                <Badge tone={byokMeta?.allowed ? 'success' : 'warning'}>
                  {byokMeta?.allowed ? `${byokMeta.planName} · 已开放` : '需升级至专业版'}
                </Badge>
              </div>
              <p className="ms-hint" style={{ margin: '4px 0 0' }}>
                进阶选项：如果你已有自己的 AI 接口密钥，可在此加密保存，不填写时默认使用果冻AI 官方通道。
              </p>
            </div>
            {byokMeta && !byokMeta.allowed && (
              <Button variant="primary" onClick={() => navigate({ page: 'billing' })}>
                前往升级方案解锁
              </Button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 14 }}>
            {(
              [
                { role: 'chat' as const, title: '深度对话通道', urlPh: 'https://api.openai.com/v1', modelPh: '如 gpt-4o-mini / deepseek-chat', needsKey: true },
                { role: 'coding' as const, title: '编程生成通道', urlPh: 'https://api.deepseek.com/v1', modelPh: '如 deepseek-chat / claude-sonnet', needsKey: true },
                { role: 'image' as const, title: '图像生成通道', urlPh: 'https://api.openai.com/v1', modelPh: '如 gpt-image-1 / flux-pro', needsKey: true },
                { role: 'speech' as const, title: '语音配音通道', urlPh: 'https://api.fish.audio', modelPh: '如 s3-pro', needsKey: true },
                { role: 'comfy' as const, title: '本地工作流算力服务', urlPh: 'http://127.0.0.1:8188', modelPh: '留空使用流程内默认模型', needsKey: false },
              ]
            ).map((item) => {
              const slot = byokDraft[item.role];
              const disabled = byokMeta ? !byokMeta.allowed : false;
              return (
                <div key={item.role} className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.94rem' }}>{item.title}</strong>
                    <Badge tone={slot.enabled && (slot.hasKey || !item.needsKey) && slot.baseUrl ? 'success' : 'neutral'}>
                      {slot.hasKey ? '已加密存密' : item.needsKey ? '未填密钥' : slot.baseUrl ? '已填地址' : '未配置'}
                    </Badge>
                  </div>
                  <Switch
                    label="优先使用此个人接口"
                    description={item.needsKey ? '启用后此能力将使用您的个人加密 API 密钥。' : '启用后工作流运行将直连此 ComfyUI 地址。'}
                    checked={slot.enabled}
                    disabled={disabled}
                    onCheckedChange={(v) =>
                      setByokDraft((prev) => ({ ...prev, [item.role]: { ...prev[item.role], enabled: v } }))
                    }
                  />
                  <div className="ms-field">
                    <label className="ms-label" htmlFor={`byok-url-${item.role}`}>服务地址</label>
                    <input
                      id={`byok-url-${item.role}`}
                      className="ms-input"
                      type="url"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={disabled}
                      value={slot.baseUrl}
                      onChange={(e) =>
                        setByokDraft((prev) => ({ ...prev, [item.role]: { ...prev[item.role], baseUrl: e.target.value } }))
                      }
                      placeholder={item.urlPh}
                    />
                  </div>
                  {item.needsKey && (
                    <div className="ms-field">
                      <label className="ms-label" htmlFor={`byok-key-${item.role}`}>
                        <span>API Key</span>
                        {slot.hasKey && <span className="ms-hint">已保存（留空保持不变）</span>}
                      </label>
                      <input
                        id={`byok-key-${item.role}`}
                        className="ms-input"
                        type="password"
                        autoComplete="off"
                        spellCheck={false}
                        disabled={disabled}
                        value={slot.apiKey}
                        onChange={(e) =>
                          setByokDraft((prev) => ({ ...prev, [item.role]: { ...prev[item.role], apiKey: e.target.value } }))
                        }
                        placeholder={slot.hasKey ? '••••••••••••••••（输入新密钥可覆盖）' : 'sk-…'}
                      />
                    </div>
                  )}
                  <div className="ms-field">
                    <label className="ms-label" htmlFor={`byok-model-${item.role}`}>默认模型名称</label>
                    <input
                      id={`byok-model-${item.role}`}
                      className="ms-input"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={disabled}
                      value={slot.model}
                      onChange={(e) =>
                        setByokDraft((prev) => ({ ...prev, [item.role]: { ...prev[item.role], model: e.target.value } }))
                      }
                      placeholder={item.modelPh}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 4 }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={disabled || testingByokRole === item.role || !slot.baseUrl.trim()}
                      onClick={async () => {
                        setTestingByokRole(item.role);
                        try {
                          const r = await api.testByok({
                            role: item.role,
                            baseUrl: slot.baseUrl.trim(),
                            apiKey: slot.apiKey.trim() || undefined,
                            model: slot.model.trim() || undefined,
                          });
                          notify({ tone: r.ok ? 'success' : 'warning', title: r.message });
                        } catch (err) {
                          notify({ tone: 'error', title: (err as Error).message });
                        } finally {
                          setTestingByokRole('');
                        }
                      }}
                    >
                      {testingByokRole === item.role ? '测试中…' : '测试连通'}
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={disabled || savingByokRole === item.role}
                      onClick={async () => {
                        setSavingByokRole(item.role);
                        try {
                          const res = await api.saveByok({
                            [item.role]: {
                              enabled: slot.enabled,
                              baseUrl: slot.baseUrl.trim(),
                              model: slot.model.trim(),
                              ...(slot.apiKey.trim() ? { apiKey: slot.apiKey.trim() } : {}),
                            },
                          });
                          setByokMeta(res);
                          setByokDraft((prev) => ({
                            ...prev,
                            [item.role]: { ...res.config[item.role], apiKey: '' },
                          }));
                          await refreshBootstrap();
                          notify({ tone: 'success', title: `已加密保存「${item.title}」配置` });
                        } catch (err) {
                          notify({ tone: 'error', title: (err as Error).message });
                        } finally {
                          setSavingByokRole('');
                        }
                      }}
                    >
                      <Save size={13} /> {savingByokRole === item.role ? '保存中…' : '保存配置'}
                    </Button>
                    {slot.hasKey && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={disabled}
                        onClick={() => setPendingClearByok({ role: item.role, title: item.title })}
                      >
                        清除密钥
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16 }}>
          <form onSubmit={handleChangePw} className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>修改登录密码</h2>
            </div>
            {user?.mustChangePassword && (
              <Badge tone="warning">系统初始化默认管理员建议尽快修改为个人强密码</Badge>
            )}
            <div className="ms-field">
              <label className="ms-label" htmlFor="sec-cur">当前密码</label>
              <input id="sec-cur" className="ms-input" type="password" required autoComplete="current-password" value={curPw} onChange={(e) => setCurPw(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="sec-new">新密码（至少 6 位）</label>
              <input id="sec-new" className="ms-input" type="password" required minLength={6} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="sec-confirm">确认新密码</label>
              <input
                id="sec-confirm"
                className="ms-input"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="请再次输入新密码"
              />
            </div>
            <Button type="submit" variant="primary" disabled={changingPw}>
              {changingPw ? '保存中…' : '保存新密码'}
            </Button>
          </form>

          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Laptop size={17} style={{ color: 'var(--brand)' }} />
              <h2 style={{ margin: 0, fontSize: '1.02rem' }}>当前活跃登录设备 ({sessions.length})</h2>
            </div>
            <p className="ms-hint" style={{ margin: 0 }}>发现陌生设备可随时一键将其踢下线。</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sessions.map((s) => (
                <div key={s.id} className="ms-card" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.86rem' }}>IP: {s.ip || '本机'}</strong>
                      {s.isCurrent && <Badge tone="brand">当前设备</Badge>}
                    </div>
                    <div className="ms-hint" title={s.userAgent} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {parseReadableDevice(s.userAgent).label}
                    </div>
                    <div className="ms-hint">最近活跃：{formatShortDateTime(s.lastUsedAt)}</div>
                  </div>
                  {!s.isCurrent && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setPendingRevokeSession(s)}
                    >
                      下线
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingClearByok)}
        onOpenChange={(v) => { if (!v) setPendingClearByok(null); }}
        title="确认清除个人接口密钥"
        description={`确定清除「${pendingClearByok?.title || ''}」已保存的加密密钥并关闭优先直连吗？清除后将自动回退至果冻AI 官方通道。`}
        confirmLabel="确认清除"
        danger
        onConfirm={async () => {
          if (!pendingClearByok) return;
          const target = pendingClearByok;
          setPendingClearByok(null);
          try {
            const res = await api.saveByok({ [target.role]: { clearKey: true, enabled: false } });
            setByokMeta(res);
            setByokDraft((prev) => ({
              ...prev,
              [target.role]: { ...res.config[target.role], apiKey: '' },
            }));
            await refreshBootstrap();
            notify({ tone: 'info', title: `已清除「${target.title}」的加密密钥` });
          } catch (err) {
            notify({ tone: 'error', title: '清除密钥失败', description: (err as Error).message });
          }
        }}
      />

      <PolicyLinks registering={false} />

      <ConfirmDialog
        open={Boolean(pendingRevokeSession)}
        onOpenChange={(v) => { if (!v) setPendingRevokeSession(null); }}
        title="确认下线该登录设备"
        description={`确定立即终止设备「${parseReadableDevice(pendingRevokeSession?.userAgent).label}」（IP: ${pendingRevokeSession?.ip || '未知'}）的登录会话吗？`}
        confirmLabel="强制下线"
        danger
        onConfirm={async () => {
          if (!pendingRevokeSession) return;
          await api.revokeMySession(pendingRevokeSession.id);
          setSessions((prev) => prev.filter((x) => x.id !== pendingRevokeSession.id));
          setPendingRevokeSession(null);
          notify({ tone: 'success', title: '已下线该设备会话' });
        }}
      />
    </div>
  );
}
