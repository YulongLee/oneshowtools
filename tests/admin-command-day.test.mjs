import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("command center compares Shanghai days at the same time and keeps activity trends in UTC", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "oneshowtools-command-day-"));
  process.env.DATA_DIR = dir;
  const { db } = await import("../server/database.mjs");
  t.after(async () => {
    db.close();
    await rm(dir, { recursive: true, force: true });
  });
  const { createAdminHandler } = await import("../server/admin.mjs");
  const start = Date.parse("2026-01-01T00:00:00+08:00");
  const now = Date.parse("2026-01-01T10:15:00+08:00");
  const yesterday = start - 86400000;
  const cutoff = now - 86400000;
  t.mock.method(Date, "now", () => now);
  const addUser = (id, at) => db.prepare(`
    INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, 'test', ?, ?)
  `).run(id, id, `${id}@example.com`, at, at);
  for (const role of ["support", "operations", "read_only"]) {
    addUser(role, 0);
    db.prepare("INSERT INTO admin_memberships (user_id, mfa_required, created_at, updated_at) VALUES (?, 0, 0, 0)").run(role);
    db.prepare("INSERT INTO admin_membership_roles (user_id, role_id, assigned_at) VALUES (?, ?, 0)")
      .run(role, `admin_role_${role}`);
  }
  const load = async (role, days = 7, path = "/api/admin/v1/command-center") => {
    const handle = createAdminHandler({ currentUser: () => ({ id: role }), currentSession: () => ({ id: role }) });
    const response = await handle(new Request(`http://localhost${path}?days=${days}`), path);
    assert.equal(response.status, 200);
    return response.json();
  };
  const empty = { registrations: 0, tasks: 0, orders: 0, payments: [] };
  const date = { day: "2026-01-01", timezone: "Asia/Shanghai" };
  assert.deepEqual((await load("support")).today, { ...date, ...empty, previous: empty });

  addUser("email", yesterday);
  addUser("late", cutoff + 1);
  addUser("sms", start);
  addUser("wechat", now);
  addUser("future", now + 1);
  const task = db.prepare(`
    INSERT INTO tasks (id, user_id, tool_id, status, created_at, updated_at)
    VALUES (?, 'email', (SELECT id FROM tools LIMIT 1), 'failed', ?, ?)
  `);
  for (const at of [yesterday - 1, yesterday, cutoff, cutoff + 1, start - 1, start, now + 1]) {
    task.run(randomUUID(), at, at);
  }
  const audit = (action, at) => db.prepare("INSERT INTO audit_events (id, action, created_at) VALUES (?, ?, ?)")
    .run(randomUUID(), action, at);
  const security = (action, result, at) => db.prepare(`
    INSERT INTO security_events (id, action, result, ip_hash, correlation_id, created_at) VALUES (?, ?, ?, '', '', ?)
  `).run(randomUUID(), action, result, at);
  audit("user.register", yesterday);
  audit("user.login", yesterday);
  security("auth.login", "success", yesterday);
  audit("user.register.sms", start);
  audit("user.login.sms", start);
  security("auth.sms.verify", "success", start);
  audit("user.register.wechat_miniprogram", now);
  security("auth.wechat_miniprogram", "success", now);
  audit("user.logout", yesterday - 86400000);
  security("auth.wechat_miniprogram", "provider_failed", yesterday - 86400000);

  const order = (id, at, amount, currency, status = "paid", updated = at) => db.prepare(`
    INSERT INTO commercial_orders (id, user_id, kind, status, amount_minor, currency, idempotency_key, created_at, updated_at)
    VALUES (?, 'email', 'credits', ?, ?, ?, ?, ?, ?)
  `).run(id, status, amount, currency, id, at, updated);
  const event = (id, occurred, created, status = "processed", type = "payment.succeeded") => db.prepare(`
    INSERT INTO commercial_payment_events
    (id, order_id, provider, provider_event_id, event_type, status, payload_hash, occurred_at, created_at)
    VALUES (?, ?, 'test', ?, ?, ?, '', ?, ?)
  `).run(randomUUID(), id, randomUUID(), type, status, occurred, created);
  order("repeat", yesterday, 100, "cny", "paid", now);
  event("repeat", cutoff, start);
  event("repeat", now, now);
  order("legacy", cutoff, 20, "usd", "paid", start);
  order("delayed", cutoff + 1, 50, "CNY", "paid", now);
  event("delayed", null, start);
  order("new", start, 200, "cny", "paid", now);
  event("new", now, now);
  order("pending", start, 400, "USD", "pending");
  order("refunded", start, 500, "CNY", "refunded");
  event("refunded", start, start);
  order("outside", yesterday - 1, 600, "USD", "paid", now);
  event("outside", null, start - 1);
  event("outside", cutoff, now, "failed");
  event("outside", cutoff, now, "processed", "payment.failed");
  order("future", now + 1, 700, "USD");

  const result = await load("support");
  assert.equal(result.meta.generatedAt, now);
  assert.deepEqual(result.today, {
    ...date, registrations: 2, tasks: 1, orders: 3,
    payments: [{ currency: "CNY", amountMinor: 250, count: 2 }, { currency: "USD", amountMinor: 20, count: 1 }],
    previous: { registrations: 1, tasks: 2, orders: 2, payments: [{ currency: "CNY", amountMinor: 100, count: 1 }] },
  });
  assert.deepEqual((await load("support", 90)).today, result.today);
  const operations = await load("operations");
  for (const summary of [operations, await load("operations", 7, "/api/admin/v1/overview")]) {
    assert.equal("paymentsByCurrency" in summary, false);
    assert.equal("paymentVolumeMinor" in summary.metrics, false);
    assert.equal("orders" in summary.metrics, false);
  }
  assert.deepEqual(operations.today, {
    ...date, registrations: 2, tasks: 1, previous: { registrations: 1, tasks: 2 },
  });
  assert.deepEqual(result.trends, [
    { day: "2025-12-30", registrations: 1, logins: 1 },
    { day: "2025-12-31", registrations: 2, logins: 1 },
    { day: "2026-01-01", registrations: 1, logins: 1 },
  ]);

  const since = now - 7 * 86400000;
  addUser("before", since - 1);
  addUser("first", since);
  for (const at of [since - 1, since, now]) task.run(randomUUID(), at, at);
  const session = db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const [user, at] of [["before", since - 1], ["first", since], ["wechat", now], ["future", now + 1]]) {
    session.run(randomUUID(), user, randomUUID(), now + 86400000, at, at);
  }

  await t.test("rolling activity includes both endpoints and agrees with UTC trends", async () => {
    const summary = await load("support");
    for (const { metrics, trends } of [summary, await load("support", 7, "/api/admin/v1/overview")]) {
      assert.equal(metrics.newUsers, 5);
      assert.equal(metrics.newUsers, trends.reduce((sum, row) => sum + row.registrations, 0));
      assert.equal(metrics.activeUsers, 2);
      assert.equal(metrics.recentTasks, 8);
      assert.equal(metrics.failedTasks, 8);
    }
    assert.deepEqual(summary.toolUsage, { executions: 8, completed: 0, failed: 8 });
    assert.equal(summary.taskTrends.reduce((sum, row) => sum + row.executions, 0), 8);
  });

  await t.test("tool rankings stop at the report timestamp and include the first millisecond", async () => {
    for (const [days, expected] of [[7, 8], [1, 5]]) {
      const { tools, meta } = await load("read_only", days, "/api/admin/v1/analytics/tools");
      assert.equal(meta.generatedAt, now);
      assert.equal(tools[0].executions, expected);
      assert.equal(tools[0].failed, expected);
      assert.equal(tools[0].lastEventAt, now);
    }
  });
});
