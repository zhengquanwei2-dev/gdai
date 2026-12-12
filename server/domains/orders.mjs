import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { body, bytes, json } from '../http.mjs';
import { db, fail, now, tx } from '../store.mjs';
import { checkRateLimit } from '../security/tenant.mjs';
import { adjustCredits, listPlans, TASK_CREDIT_COSTS } from './billing.mjs';

function prepareSandbox() {
  const key = process.env.MOSHU_SANDBOX_PAYMENT_WEBHOOK_SECRET;
  if (process.env.MOSHU_PAYMENT_MODE !== 'sandbox' || !key || key.length < 24)
    fail('暂未开放在线支付，请使用兑换码。', 503);
  db.exec(`CREATE TABLE IF NOT EXISTS sandbox_orders(
    id TEXT PRIMARY KEY, userId TEXT REFERENCES users ON DELETE CASCADE, requestId TEXT, planId TEXT,
    amountCents INTEGER, credits INTEGER, state TEXT, eventId TEXT UNIQUE, createdAt TEXT, paidAt TEXT,
    UNIQUE(userId,requestId))`);
  return key;
}

export async function handleOrders(req, res, url, user) {
  const path = url.pathname;
  if (path === '/api/billing/quote' && req.method === 'POST') {
    const { kind, quantity = 1 } = await body(req, 4096);
    if (
      !Object.hasOwn(TASK_CREDIT_COSTS, kind) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100
    )
      fail('请选择有效的创作项目和数量');
    const unit = TASK_CREDIT_COSTS[kind];
    json(res, { kind, quantity, unit, total: unit * quantity });
    return true;
  }
  if (path === '/api/billing/orders') {
    if (!user) fail('请先登录', 401);
    prepareSandbox();
    if (req.method === 'GET') {
      json(res, {
        orders: db
          .prepare('SELECT * FROM sandbox_orders WHERE userId=? ORDER BY createdAt DESC LIMIT 50')
          .all(user.id),
      });
      return true;
    }
    if (req.method !== 'POST') fail('无效操作', 405);
    checkRateLimit(req, 'sandbox-orders:' + user.id, 15, 60000);
    const { planId, requestId } = await body(req, 4096);
    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(requestId)) fail('操作编号无效');
    const plan = listPlans().find((p) => p.id === planId && p.priceCents > 0);
    if (!plan) fail('方案不可用');
    const order = tx(() => {
      db.prepare("INSERT OR IGNORE INTO sandbox_orders VALUES(?,?,?,?,?,?,'pending',NULL,?,NULL)").run(
        randomUUID(),
        user.id,
        requestId,
        plan.id,
        plan.priceCents,
        plan.monthlyCredits,
        now(),
      );
      const saved = db
        .prepare('SELECT * FROM sandbox_orders WHERE userId=? AND requestId=?')
        .get(user.id, requestId);
      if (saved.planId !== planId) fail('该订单已绑定其他方案', 409);
      return saved;
    });
    json(res, { order }, 201);
    return true;
  }
  if (path !== '/api/public/billing/sandbox-callback' || req.method !== 'POST') return false;
  const key = prepareSandbox();
  const raw = await bytes(req, 8192);
  const signature = String(req.headers['x-payment-signature'] || '');
  const correct = createHmac('sha256', key).update(raw).digest();
  if (!/^[a-f0-9]{64}$/i.test(signature) || !timingSafeEqual(correct, Buffer.from(signature, 'hex')))
    fail('订单校验失败', 403);
  let event;
  try {
    event = JSON.parse(raw.toString());
  } catch {
    fail('无效订单');
  }
  if (
    typeof event?.orderId !== 'string' ||
    typeof event.eventId !== 'string' ||
    !event.eventId ||
    event.eventId.length > 120
  )
    fail('订单信息缺失');
  tx(() => {
    const order = db.prepare('SELECT * FROM sandbox_orders WHERE id=?').get(event.orderId);
    if (!order || order.amountCents !== event.amountCents || event.currency !== 'CNY')
      fail('订单金额或币种不符', 409);
    if (order.eventId === event.eventId) return;
    if (
      order.state !== 'pending' ||
      db.prepare('SELECT 1 FROM sandbox_orders WHERE eventId=?').get(event.eventId)
    )
      fail('重复入账', 409);
    adjustCredits({
      userId: order.userId,
      delta: order.credits,
      kind: 'sandbox_purchase',
      reason: '测试订单积分',
      idempotencyKey: 'sandbox:' + order.id,
    });
    db.prepare("UPDATE sandbox_orders SET state='paid',eventId=?,paidAt=? WHERE id=?").run(
      event.eventId,
      now(),
      order.id,
    );
  });
  json(res, { ok: true });
  return true;
}
