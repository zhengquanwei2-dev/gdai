import { useMemo, useState } from 'react';
import { Coins, Download, Search } from 'lucide-react';
import { creditKindName, ledgerDetails } from '../core/billing';
import { useRouter } from '../core/router';
import { useToast } from '../core/store';
import type { CreditLedgerEntry } from '../core/types';
import { Badge, Button } from '../ui/Primitives';

const FILTERS = ['全部', '入账', '对话', '生图', '编程', '配音', '工作流', '预占中', '已退回', '待核对'] as const;
type Filter = typeof FILTERS[number];

const beijingTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function readableReason(row: CreditLedgerEntry) {
  const reason = row.reason?.trim() || '积分变动';
  if (/HTTP\s*404|not supported|model.*not found/i.test(reason)) return '所选模型暂不可用';
  if (/HTTP\s*50[0234]|gateway|非 JSON 响应/i.test(reason)) return '模型服务暂时异常';
  if (/HTTP\s*429|rate limit|too many/i.test(reason)) return '模型服务繁忙';
  if (/timeout|timed out|ECONNREFUSED|ENOTFOUND|network|fetch failed/i.test(reason)) return '网络连接超时';
  return reason.replace(/模枢/g, '果冻AI').replace(/（(chat|image|auto|comfy|code)）/g, (_, kind) => `（${creditKindName(kind)}）`);
}

function describeRow(row: CreditLedgerEntry) {
  const { status, paid, estimate, returned } = ledgerDetails(row);
  const kind = String(row.metadata?.mode || row.metadata?.studio || row.kind);
  const label = creditKindName(kind);
  const reason = readableReason(row);
  const time = beijingTime.format(new Date(row.createdAt));
  const change = `${row.amount > 0 ? '+' : ''}${row.amount.toLocaleString()}`;
  const search = [time, label, reason, kind, row.kind, status, change, row.amount, row.taskId, paid, estimate, returned].join(' ').toLowerCase();
  return { row, time, label, reason, change, paid, estimate, returned, status, search };
}

function matchesFilter(item: ReturnType<typeof describeRow>, filter: Filter) {
  switch (filter) {
    case '全部': return true;
    case '入账': return item.status === '已入账' && item.row.amount > 0;
    case '对话': return /对话|智能调度|chat|auto|策划|问答/.test(item.search);
    case '生图': return /生图|图像|绘图|image|comfy|出图/.test(item.search);
    case '编程': return /编程|code/.test(item.search);
    case '配音': return /配音|语音|speech|tts/.test(item.search);
    case '工作流': return /工作流|comfy|workflow/.test(item.search);
    case '已退回': return item.status === '已退回' || item.returned != null || item.row.kind === 'refund';
    default: return item.status === filter;
  }
}

function csvCell(value: string | number | null): string {
  if (value == null) return '';
  if (typeof value === 'number') return String(value);
  const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function BillingLedger({ ledger }: { ledger: CreditLedgerEntry[] }) {
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<Filter>('全部');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(8);
  const records = useMemo(() => ledger.map(describeRow), [ledger]);
  const query = search.trim().toLowerCase();
  const filtered = records.filter((item) => matchesFilter(item, filter) && item.search.includes(query));

  function exportCsv() {
    const lines = [
      ['时间（北京时间）', '类型', '说明', '预计', '实付', '退回', '账面变动', '可用余额', '状态', '任务编号'],
      ...filtered.map(({ row, time, label, reason, estimate, paid, returned, status }) => [
        time, label, reason, estimate, paid, returned, row.amount, row.balanceAfter, status, row.taskId,
      ]),
    ];
    const csv = lines.map((line) => line.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `gdai-credit-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify({ tone: 'success', title: `已导出 ${filtered.length} 条积分流水` });
  }

  return (
    <section aria-label="积分变动流水" className="billing-section">
      <div className="billing-heading">
        <h2><Coins size={18} /> 积分账本明细 <span key={filtered.length} className="ms-hint">{filtered.length} / 最近 {ledger.length} 条</span></h2>
        <Button size="sm" onClick={exportCsv} disabled={!filtered.length}><Download size={14} /> 导出 CSV</Button>
      </div>
      <p className="ms-hint">提交时预占积分，结算后显示实付。待核对的任务仍占用额度，确认结果后再决定是否重试。</p>
      <div className="ms-filter-row">
        <div className="ms-search-field">
          <Search size={16} className="ms-search-icon" aria-hidden="true" />
          <input
            type="search" className="ms-input ms-search-input" value={search}
            onChange={(event) => { setSearch(event.target.value); setLimit(8); }}
            placeholder="搜索说明、积分或任务编号" aria-label="搜索积分流水"
          />
        </div>
        <div className="ms-chip-rail billing-filters" role="group" aria-label="按流水类型筛选">
          {FILTERS.map((option) => (
            <button
              key={option} type="button" className={`ms-chip ${filter === option ? 'is-active' : ''}`}
              aria-pressed={filter === option} onClick={() => { setFilter(option); setLimit(8); }}
            >{option}</button>
          ))}
        </div>
      </div>
      <div className="ms-table-wrap" role="region" aria-label="积分账本明细">
        <table className="ms-table ms-table-responsive billing-ledger">
          <thead>
            <tr>
              <th scope="col">北京时间</th>
              <th scope="col">类型与说明</th>
              <th scope="col">预计</th>
              <th scope="col">实付</th>
              <th scope="col">退回</th>
              <th scope="col">账面变动</th>
              <th scope="col">可用余额</th>
              <th scope="col">状态</th>
            </tr>
          </thead>
          <tbody>
            {!filtered.length && <tr><td colSpan={8} className="billing-empty">暂无符合条件的积分流水</td></tr>}
            {filtered.slice(0, limit).map(({ row, time, label, reason, estimate, paid, returned, change, status }) => (
              <tr key={row.id}>
                <td data-label="北京时间"><time dateTime={row.createdAt}>{time}</time></td>
                <td data-label="类型与说明">
                  <div>
                    <strong>{label}</strong>
                    {reason !== label && <small>{reason}</small>}
                    {row.taskId && status === '待核对' && <small>任务 {row.taskId}</small>}
                  </div>
                </td>
                <td data-label="预计">{estimate?.toLocaleString() ?? '—'}</td>
                <td data-label="实付">{paid?.toLocaleString() ?? '—'}</td>
                <td data-label="退回">{returned?.toLocaleString() ?? '—'}</td>
                <td data-label="账面变动" className={row.amount > 0 ? 'billing-positive' : ''}>
                  {row.status === 'reserved' ? '预占中' : change}
                </td>
                <td data-label="可用余额">{row.balanceAfter.toLocaleString()}</td>
                <td data-label="状态">
                  <Badge tone={row.status === 'reserved' ? 'warning' : row.status === 'settled' ? 'success' : 'neutral'}>
                    {status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="billing-actions">
        {filtered.length > limit && <Button onClick={() => setLimit(limit + 8)}>显示更多流水</Button>}
        {filtered.some((item) => item.status === '待核对') && (
          <Button onClick={() => navigate({ page: 'support' })}>联系管理员核对</Button>
        )}
      </div>
    </section>
  );
}
