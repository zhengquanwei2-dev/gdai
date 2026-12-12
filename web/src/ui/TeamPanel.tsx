import { useEffect, useState } from 'react';
import { api, request } from '../core/api';
import { useProjects, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { Button } from './Primitives';
import { Modal } from './Modal';

type Team = { id: string; name: string; team: boolean; memberRole: string };
type Member = { id: string; displayName: string; username: string; role: string };
type Budget = { monthlyLimit: number | null; used: number };
const row = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;
export function TeamPanel() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const [current, setCurrent] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('viewer');
  const [invite, setInvite] = useState('');
  const [token, setToken] = useState('');
  const [budget, setBudget] = useState<Budget>();
  const [limit, setLimit] = useState('');
  const [title, setTitle] = useState('');
  const { refreshProjects } = useProjects();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const team = teams.find((t) => t.id === current);
  const url = '/api/workspaces/' + current;
  async function act(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify({ tone: 'error', title: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  async function list(id = '') {
    const result = await request<{ workspaces: Team[] }>('/api/workspaces');
    const groups = result.workspaces.filter((w) => w.team);
    setTeams(groups);
    setCurrent(id || groups[0]?.id || '');
  }
  useEffect(() => {
    if (!open || !current) return;
    let live = true;
    setInvite('');
    setMembers([]);
    setBudget(undefined);
    Promise.all([request<{ members: Member[] }>(url + '/members'), request<Budget>(url + '/budget')])
      .then(([r, b]) => {
        if (live) {
          setMembers(r.members);
          setBudget(b);
          setLimit(String(b.monthlyLimit ?? ''));
        }
      })
      .catch((e) => notify({ tone: 'error', title: e.message }));
    return () => {
      live = false;
    };
  }, [current, open]);
  async function changeMember(m: Member, next?: string) {
    await request(url + '/members/' + m.id, {
      method: next ? 'PATCH' : 'DELETE',
      body: next ? { role: next } : undefined,
    });
    setMembers(
      next
        ? members.map((item) => (item.id === m.id ? { ...item, role: next } : item))
        : members.filter((item) => item.id !== m.id),
    );
  }
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setOpen(true);
          void act(() => list());
        }}
      >
        团队协作
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="团队协作"
        description="团队项目对成员可见。团队项目使用团队所有者的积分，受每月预算限制。"
      >
        <fieldset
          disabled={busy}
          style={{ display: 'grid', gap: 16, minWidth: 0, padding: 0, border: 0, margin: 0 }}
        >
          <div style={row}>
            <input
              style={{ flex: '1 1 180px' }}
              className="ms-input"
              placeholder="新团队名称"
              aria-label="新团队名称"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button
              disabled={!name.trim()}
              onClick={() =>
                act(async () => {
                  const r = await request<{ workspace: Team }>('/api/workspaces', {
                    method: 'POST',
                    body: { name, team: true },
                  });
                  setName('');
                  await list(r.workspace.id);
                })
              }
            >
              创建团队
            </Button>
          </div>
          <div style={row}>
            <input
              style={{ flex: '1 1 180px' }}
              className="ms-input"
              placeholder="收到的团队邀请码"
              aria-label="收到的团队邀请码"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <Button
              disabled={!token.trim()}
              onClick={() =>
                act(async () => {
                  const r = await request<{ workspaceId: string }>('/api/workspaces/invites/accept', {
                    method: 'POST',
                    body: { token: token.trim() },
                  });
                  setToken('');
                  await list(r.workspaceId);
                  await refreshProjects();
                })
              }
            >
              加入团队
            </Button>
          </div>
          {team && (
            <>
              <select
                aria-label="当前团队"
                className="ms-select"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              >
                {teams.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {team.memberRole !== 'viewer' && (
                <div style={row}>
                  <input
                    style={{ flex: '1 1 180px' }}
                    className="ms-input"
                    placeholder="团队项目名称"
                    aria-label="团队项目名称"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Button
                    disabled={!title.trim()}
                    variant="primary"
                    onClick={() =>
                      act(async () => {
                        const p = await api.createProject({
                          title,
                          workspaceId: current,
                          category: '全套出品',
                        });
                        await refreshProjects();
                        setOpen(false);
                        navigate({ page: 'produce', projectId: p.id });
                      })
                    }
                  >
                    新建团队作品
                  </Button>
                </div>
              )}
              {budget && (
                <div>
                  本月已用及预占 {budget.used} 积分，预算 {budget.monthlyLimit ?? '未设置'}
                </div>
              )}
              {team.memberRole === 'owner' && (
                <>
                  <div style={row}>
                    <input
                      className="ms-input"
                      type="number"
                      min={0}
                      max={100000000}
                      style={{ flex: '1 1 170px' }}
                      aria-label="每月积分预算"
                      placeholder="每月积分预算，留空不限"
                      value={limit}
                      onChange={(e) => setLimit(e.target.value)}
                    />
                    <Button
                      onClick={() =>
                        act(async () =>
                          setBudget(
                            await request<Budget>(url + '/budget', {
                              method: 'PUT',
                              body: { monthlyLimit: limit === '' ? null : Number(limit) },
                            }),
                          ),
                        )
                      }
                    >
                      更新预算
                    </Button>
                  </div>
                  <div style={row}>
                    <input
                      className="ms-input"
                      style={{ flex: '1 1 150px' }}
                      aria-label="邀请用户名"
                      placeholder="对方用户名"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                    <select
                      className="ms-select"
                      style={{ width: 'auto' }}
                      aria-label="邀请权限"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      <option value="viewer">只读</option>
                      <option value="editor">编辑</option>
                    </select>
                    <Button
                      disabled={!username.trim()}
                      onClick={() =>
                        act(async () => {
                          const r = await request<{ token: string }>(url + '/invites', {
                            method: 'POST',
                            body: { username, role },
                          });
                          setInvite(r.token);
                        })
                      }
                    >
                      生成邀请码
                    </Button>
                  </div>
                  {invite && (
                    <label>
                      仅受邀账号可使用，7 天内有效
                      <input
                        className="ms-input"
                        readOnly
                        value={invite}
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                  )}
                </>
              )}
              {members.map((m) => (
                <div key={m.id} style={row}>
                  <b style={{ flex: '1 1 100px', overflowWrap: 'anywhere' }}>
                    {m.displayName} @{m.username}
                  </b>
                  <span>{m.role === 'owner' ? '所有者' : m.role === 'editor' ? '编辑' : '只读'}</span>
                  {team.memberRole === 'owner' && m.role !== 'owner' && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => act(() => changeMember(m, m.role === 'editor' ? 'viewer' : 'editor'))}
                      >
                        {m.role === 'editor' ? '设为只读' : '允许编辑'}
                      </Button>
                      <Button size="sm" onClick={() => act(() => changeMember(m))}>
                        移除
                      </Button>
                    </>
                  )}
                </div>
              ))}
            </>
          )}
        </fieldset>
      </Modal>
    </>
  );
}
