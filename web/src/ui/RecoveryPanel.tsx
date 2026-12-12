import { useEffect, useState } from 'react';
import { request } from '../core/api';
import { useAuth } from '../core/store';
import { useHumanChallenge } from '../core/useHumanChallenge';
import { HumanChallengeField } from './HumanChallengeField';
import { Button } from './Primitives';

export function RecoveryPanel({ bind = false }: { bind?: boolean }) {
  const { authConfig } = useAuth();
  if (!authConfig.recoveryEnabled) return null;
  return (
    <details className="ms-card ms-card-pad" style={{ marginBottom: 14 }}>
      <summary style={{ cursor: 'pointer' }}>{bind ? '设置找回密码专用邮箱' : '通过已验证邮箱找回'}</summary>
      <EmailForm bind={bind} />
    </details>
  );
}
function EmailForm({ bind }: { bind: boolean }) {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const challenge = useHumanChallenge('password-reset');
  useEffect(() => {
    if (bind)
      request<{ email: string }>('/api/auth/recovery/status')
        .then((r) => setInfo(r.email ? '当前找回邮箱为 ' + r.email : '绑定后可通过邮箱找回密码。'))
        .catch((e) => setInfo(e.message));
  }, [bind]);
  async function send() {
    if (busy) return;
    setBusy(true);
    try {
      const action = sent ? (bind ? 'verify' : 'reset') : bind ? 'bind' : 'request';
      const body = sent
        ? bind
          ? { code }
          : { username, code, newPassword: password }
        : bind
          ? { email, password }
          : { username, humanChallenge: challenge.proof };
      await request('/api/auth/recovery/' + action, { method: 'POST', body });
      setInfo(
        sent
          ? bind
            ? '已验证找回邮箱。'
            : '密码已更新，请重新登录。'
          : bind
            ? '请查看找回邮箱，验证码 10 分钟内有效。'
            : '如已绑定找回邮箱，验证码将发送至该邮箱。也可提交人工申请。',
      );
      setSent(!sent);
      setPassword('');
      setCode('');
    } catch (e) {
      setInfo((e as Error).message);
    } finally {
      if (!bind) void challenge.refresh();
      setBusy(false);
    }
  }
  return (
    <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
      {!sent &&
        (bind ? (
          <label>
            找回邮箱
            <input
              type="email"
              className="ms-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        ) : (
          <>
            <label>
              用户名
              <input className="ms-input" value={username} onChange={(e) => setUsername(e.target.value)} />
            </label>
            <HumanChallengeField
              id="mail-reset-proof"
              {...challenge}
              onRefresh={() => void challenge.refresh()}
              onAnswer={challenge.setAnswer}
            />
          </>
        ))}
      {sent && (
        <label>
          邮件验证码
          <input
            className="ms-input"
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
      )}
      {bind !== sent && (
        <label>
          {bind ? '当前密码' : '新密码'}
          <input
            className="ms-input"
            type="password"
            autoComplete={bind ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      )}
      <Button type="button" disabled={busy} onClick={send}>
        {sent ? (bind ? '确认绑定' : '设置新密码') : '获取验证码'}
      </Button>
      {sent && (
        <Button
          type="button"
          disabled={busy}
          onClick={() => {
            setSent(false);
            setCode('');
            setInfo('');
          }}
        >
          返回
        </Button>
      )}
      {info && (
        <p role="status" style={{ overflowWrap: 'anywhere' }}>
          {info}
        </p>
      )}
    </div>
  );
}
