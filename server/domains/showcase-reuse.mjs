import { db, fail, now, tx } from '../store.mjs';

db.exec(`CREATE TABLE IF NOT EXISTS showcase_followup(
  userId TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE, firstAt TEXT NOT NULL,
  answer TEXT NOT NULL, updatedAt TEXT NOT NULL
);`);

// One account, one first delivery. Multiple revisions of that project never qualify as reuse.
function followupQuery(forAccount) {
  return `WITH exports AS (
    SELECT u.userId, u.projectId, u.createdAt, julianday(u.createdAt) AS stamp,
      row_number() OVER (PARTITION BY u.userId ORDER BY julianday(u.createdAt), u.rowid) AS ordinal
    FROM production_usage u JOIN projects p ON p.id=u.projectId AND p.ownerUserId=u.userId
    WHERE u.event='export' ${forAccount ? 'AND u.userId=:userId' : ''}
  ), deliveries AS (
    SELECT f.userId, f.createdAt AS firstAt, f.stamp, min(e.stamp) AS nextAt
    FROM exports f LEFT JOIN exports e ON e.userId=f.userId AND e.projectId<>f.projectId
      AND e.ordinal>1 AND e.stamp<=f.stamp+7
    WHERE f.ordinal=1 GROUP BY f.userId
  ), followup AS (
    SELECT d.userId, d.firstAt, d.stamp, d.nextAt IS NOT NULL AS hasExport,
      CASE WHEN r.answer='reused' AND (d.nextAt IS NULL OR d.nextAt>julianday(r.updatedAt))
        THEN 'demand' ELSE r.answer END AS answer
    FROM deliveries d LEFT JOIN showcase_followup r ON r.userId=d.userId AND r.firstAt=d.firstAt
  )`;
}

export function reuseFeedback(userId, input) {
  return tx(() => {
    if (input?.answer === null) db.prepare('DELETE FROM showcase_followup WHERE userId=?').run(userId);
    const row = db.prepare(`${followupQuery(true)} SELECT * FROM followup`).get({ userId });
    if (input !== undefined && input?.answer !== null) {
      if (!row) fail('首次打包导出后可提交反馈。', 409);
      const answer = input?.answer;
      if (!['none', 'demand', 'reused'].includes(answer)) fail('请选择有效的反馈。');
      if (answer === 'reused' && !row.hasExport) fail('七天内尚无其他项目的打包记录。', 409);
      db.prepare(`INSERT INTO showcase_followup VALUES(?,?,?,?) ON CONFLICT(userId) DO UPDATE SET
        firstAt=excluded.firstAt, answer=excluded.answer, updatedAt=excluded.updatedAt`).run(
        userId, row.firstAt, answer, now(),
      );
      row.answer = answer;
    }
    if (!row) return { eligible: false };
    return { eligible: true, firstAt: row.firstAt, canConfirm: !!row.hasExport, answer: row.answer };
  });
}

export function reuseOverview(since, until) {
  const rows = db.prepare(`${followupQuery(false)}
    SELECT stamp>=julianday(:since) AS currentWeek, count(*) AS eligible,
      count(answer) AS responses, sum(answer IN ('demand','reused')) AS secondDemand,
      sum(answer='reused') AS reusedWithin7Days
    FROM followup WHERE stamp>=julianday(:since)-7 AND stamp<julianday(:until)
    GROUP BY currentWeek`).all({ since, until });
  function cohort(week) {
    const result = rows.find((r) => r.currentWeek === week);
    const secondDemand = result?.secondDemand || 0;
    const reusedWithin7Days = result?.reusedWithin7Days || 0;
    return {
      eligible: result?.eligible || 0,
      responses: result?.responses || 0,
      secondDemand,
      reusedWithin7Days,
      reuseRate: secondDemand ? reusedWithin7Days / secondDemand : null,
    };
  }
  return { current: cohort(1), mature: cohort(0) };
}
