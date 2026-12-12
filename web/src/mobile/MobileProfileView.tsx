import React, { useState } from 'react';
import {
  ChevronRight,
  Coins,
  Gift,
  HelpCircle,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Sparkles,
  Sun,
} from 'lucide-react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import { PolicyLinks } from '../ui/PolicyLinks';
import { type AccentPalette, useAuth, useBilling, useTheme, useToast } from '../core/store';
import { Badge, Button } from '../ui/Primitives';
import { MobileBottomSheet } from './MobileBottomSheet';
import { switchViewMode } from './useMobileMode';

const ACCENT_SWATCHES: Array<{ id: AccentPalette; label: string; color: string }> = [
  { id: 'celadon', label: '青瓷绿', color: '#0c6b53' },
  { id: 'indigo', label: '远山蓝', color: '#1d4ed8' },
  { id: 'amber', label: '琥珀金', color: '#b45309' },
  { id: 'plum', label: '墨梅紫', color: '#6d28d9' },
  { id: 'cinnabar', label: '朱砂红', color: '#be123c' },
];

export function MobileProfileView() {
  const { navigate } = useRouter();
  const { user, logout } = useAuth();
  const { billing, refreshBilling } = useBilling();
  const { resolvedTheme, toggleTheme, accent, setAccent } = useTheme();
  const { notify } = useToast();

  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemCode, setRedeemCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const [pwOpen, setPwOpen] = useState(false);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const [supportOpen, setSupportOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketBody, setTicketBody] = useState('');
  const [ticketSending, setTicketSending] = useState(false);

  const handleRedeem = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!redeemCode.trim() || redeeming) return;
    setRedeeming(true);
    try {
      const res = await api.redeemCode(redeemCode.trim());
      setRedeemCode('');
      await refreshBilling();
      notify({ tone: 'success', title: `兑换成功！已到账 +${res.creditsAdded.toLocaleString()} 积分` });
      setRedeemOpen(false);
    } catch (err) {
      notify({ tone: 'error', title: '兑换失败', description: (err as Error).message });
    } finally {
      setRedeeming(false);
    }
  };

  const handleChangePw = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (newPw !== confirmPw) {
      notify({ tone: 'warning', title: '两次输入的新密码不一致' });
      return;
    }
    setPwSaving(true);
    try {
      await api.changePassword(oldPw, newPw);
      setOldPw('');
      setNewPw('');
      setConfirmPw('');
      setPwOpen(false);
      notify({ tone: 'success', title: '登录密码已更新' });
    } catch (err) {
      notify({ tone: 'error', title: '修改失败', description: (err as Error).message });
    } finally {
      setPwSaving(false);
    }
  };

  const handleTicket = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!ticketSubject.trim() || !ticketBody.trim() || ticketSending) return;
    setTicketSending(true);
    try {
      await api.createTicket({
        subject: ticketSubject.trim(),
        body: ticketBody.trim(),
        category: 'feature',
        priority: 'normal',
      });
      setTicketSubject('');
      setTicketBody('');
      setSupportOpen(false);
      notify({ tone: 'success', title: '反馈已提交，收到回复后会推送到右上角通知' });
    } catch (err) {
      notify({ tone: 'error', title: '提交反馈失败', description: (err as Error).message });
    } finally {
      setTicketSending(false);
    }
  };

  return (
    <div className="m-body">
      {/* User Identity Card */}
      <section className="m-card-hero" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: '50%',
            background: 'var(--brand)',
            color: 'var(--ink-on-brand)',
            fontSize: '1.25rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {(user?.displayName || user?.username || '果').slice(0, 1).toUpperCase()}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '1.1rem' }}>{user?.displayName || user?.username}</strong>
            <Badge tone="brand">{billing?.plan?.name || '体验版'}</Badge>
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            @{user?.username}
          </div>
        </div>
      </section>

      {/* Credits Balance Card */}
      <section className="m-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--ink-muted)', fontWeight: 650 }}>
            <Coins size={15} style={{ color: 'var(--brand)' }} /> 当前可用积分
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 850, fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
            {(billing?.account?.availableCredits ?? 0).toLocaleString()}
          </div>
        </div>
        <Button variant="primary" onClick={() => setRedeemOpen(true)} style={{ borderRadius: 999 }}>
          <Gift size={15} /> 兑换充值
        </Button>
      </section>

      {/* Theme & Accent Swatches */}
      <section className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.94rem' }}>
            <Palette size={17} style={{ color: 'var(--brand)' }} /> 外观与主题色
          </span>
          <Button size="sm" variant="secondary" onClick={(e) => toggleTheme(e)} style={{ borderRadius: 999 }}>
            {resolvedTheme === 'dark' ? <><Sun size={14} /> 切换浅色</> : <><Moon size={14} /> 切换深色</>}
          </Button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {ACCENT_SWATCHES.map((sw) => (
            <button
              key={sw.id}
              type="button"
              aria-label={`选择主题色 ${sw.label}`}
              aria-pressed={accent === sw.id}
              onClick={() => setAccent(sw.id)}
              style={{
                flex: 1,
                minHeight: 38,
                borderRadius: 12,
                background: sw.color,
                border: accent === sw.id ? '3px solid var(--ink-primary)' : '2px solid transparent',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              {sw.label.slice(0, 2)}
            </button>
          ))}
        </div>
      </section>

      {/* Grouped Settings & Help */}
      <div className="m-list-group">
        <button type="button" className="m-list-row" onClick={() => navigate('/settings/mascot')}>
          <span><Sparkles size={18} /> 小果冻、动效与声音</span>
          <ChevronRight size={17} />
        </button>
        <button type="button" className="m-list-row" onClick={() => navigate('/billing')}>
          <span><Coins size={18} /> 积分明细与方案</span>
          <ChevronRight size={17} />
        </button>
        <button type="button" className="m-list-row" onClick={() => navigate('/settings/security')}>
          <span><Lock size={18} /> 设备管理与账号设置</span>
          <ChevronRight size={17} />
        </button>
        <button type="button" className="m-list-row" onClick={() => navigate('/support')}>
          <span><HelpCircle size={18} /> 帮助中心与工单进度</span>
          <ChevronRight size={17} />
        </button>
        <button type="button" className="m-list-row" onClick={() => setPwOpen(true)}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Lock size={18} style={{ color: 'var(--brand)' }} /> 修改登录密码
          </span>
          <ChevronRight size={17} style={{ color: 'var(--ink-muted)' }} />
        </button>
        <button type="button" className="m-list-row" onClick={() => setSupportOpen(true)}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <HelpCircle size={18} style={{ color: 'var(--brand)' }} /> 意见反馈与联系客服
          </span>
          <ChevronRight size={17} style={{ color: 'var(--ink-muted)' }} />
        </button>
        <button type="button" className="m-list-row" onClick={() => switchViewMode('desktop')}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Monitor size={18} style={{ color: 'var(--ink-secondary)' }} /> 切换电脑完整版
          </span>
          <ChevronRight size={17} style={{ color: 'var(--ink-muted)' }} />
        </button>
        <button
          type="button"
          className="m-list-row"
          style={{ color: 'var(--danger)' }}
          onClick={() => logout()}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <LogOut size={18} /> 退出登录
          </span>
        </button>
      </div>

      <p style={{ margin: 0, textAlign: 'center', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
        编程、工作流、灵感白板等重度功能建议在电脑打开 www.gdai.fun 使用
      </p>

      {/* Redeem Code Bottom Sheet */}
      <MobileBottomSheet open={redeemOpen} onClose={() => setRedeemOpen(false)} title="兑换码充值">
        <form onSubmit={handleRedeem} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            输入活动福利码或升级兑换码，积分立即到账。
          </p>
          <input
            className="ms-input"
            required
            value={redeemCode}
            onChange={(e) => setRedeemCode(e.target.value)}
            placeholder="例如 MS-A1B2C3D4"
            style={{ minBlockSize: 44 }}
          />
          <Button type="submit" variant="primary" size="lg" disabled={!redeemCode.trim() || redeeming} style={{ borderRadius: 999 }}>
            {redeeming ? '核验中…' : '立即兑换'}
          </Button>
        </form>
      </MobileBottomSheet>

      <PolicyLinks registering={false} />

      {/* Change Password Bottom Sheet */}
      <MobileBottomSheet open={pwOpen} onClose={() => setPwOpen(false)} title="修改登录密码">
        <form onSubmit={handleChangePw} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="ms-input" type="password" required value={oldPw} onChange={(e) => setOldPw(e.target.value)} placeholder="输入当前密码" style={{ minBlockSize: 44 }} />
          <input className="ms-input" type="password" required minLength={6} value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="输入新密码（至少 6 位）" style={{ minBlockSize: 44 }} />
          <input className="ms-input" type="password" required minLength={6} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="再次确认新密码" style={{ minBlockSize: 44 }} />
          <Button type="submit" variant="primary" size="lg" disabled={pwSaving} style={{ borderRadius: 999 }}>
            {pwSaving ? '保存中…' : '确认修改密码'}
          </Button>
        </form>
      </MobileBottomSheet>

      {/* Support Feedback Bottom Sheet */}
      <MobileBottomSheet open={supportOpen} onClose={() => setSupportOpen(false)} title="意见反馈与工单">
        <form onSubmit={handleTicket} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="ms-input" required value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} placeholder="简要说明你的问题或建议" style={{ minBlockSize: 44 }} />
          <textarea className="ms-textarea" required rows={4} value={ticketBody} onChange={(e) => setTicketBody(e.target.value)} placeholder="详细描述你遇到的情况…" />
          <Button type="submit" variant="primary" size="lg" disabled={ticketSending} style={{ borderRadius: 999 }}>
            {ticketSending ? '提交中…' : '提交反馈'}
          </Button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}
