import { useRef } from 'react';
import { CreditQuote, useCreditQuote } from '../core/billing';
import { useBilling } from '../core/store';

export function useMobileGeneration(kind: 'speech' | 'image') {
  const { refreshBilling, billingError } = useBilling();
  const quote = useCreditQuote(kind);
  const blocked = quote.total == null || quote.insufficient || quote.dailyExceeded;
  const pending = useRef<{ key: string; id: string } | null>(null);

  // Reuse the same server request after a lost response until the inputs change.
  async function submit(payload: object, send: (requestId: string) => Promise<unknown>) {
    const key = JSON.stringify(payload);
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
    await send(pending.current.id);
    pending.current = null;
  }

  const price = (
    <div className="ms-hint" role="status">
      <CreditQuote kind={kind} />
      {billingError && <button type="button" className="ms-btn ms-btn-sm" onClick={refreshBilling}>重新报价</button>}
    </div>
  );
  return { blocked, price, total: quote.total, submit };
}
