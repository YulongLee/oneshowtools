import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("customer records separate user, billing and ledger access", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "oneshowtools-customer-access-"));
  process.env.DATA_DIR = dir;
  const { db } = await import("../server/database.mjs");
  t.after(async () => {
    db.close();
    await rm(dir, { recursive: true, force: true });
  });
  const { createAdminHandler } = await import("../server/admin.mjs");
  const addUser = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, 'test', 1, 1)
  `);
  addUser.run("customer", "Customer", "customer@example.com");
  db.exec(`
    INSERT INTO subscriptions (id, user_id, plan_id, provider, status, created_at, updated_at)
    VALUES ('sub-1', 'customer', 'plan_pro', 'test-provider', 'active', 1, 1);
    INSERT INTO invoices (id, user_id, provider, provider_invoice_id, status, amount_paid, hosted_url, created_at)
    VALUES ('invoice-1', 'customer', 'test-provider', 'external-1', 'paid', 3225, 'https://example.com/invoice-1', 1);
    INSERT INTO credit_ledger (id, user_id, type, amount, description_zh, description_en, reference_type, reference_id, created_at)
    VALUES ('ledger-1', 'customer', 'welcome', 147, '测试积分', 'Test credits', 'user', 'customer', 1);
    INSERT INTO tasks (id, user_id, tool_id, status, credit_cost, created_at, updated_at)
    VALUES ('task-1', 'customer', (SELECT id FROM tools LIMIT 1), 'completed', 27, 1, 1);
  `);

  const listPath = "/api/admin/v1/users?q=customer&status=active";
  const detailPath = "/api/admin/v1/users/customer";
  const taskPath = "/api/admin/v1/tasks";
  for (const [role, billing, credits, manage] of [
    ["privacy", false, false, false],
    ["operations", false, true, false],
    ["support", true, true, false],
    ["read_only", true, true, false],
    ["finance", true, true, true],
    ["super_admin", true, true, true],
    ["tool_manager", false, false, false],
  ]) {
    await t.test(role, async () => {
      addUser.run(role, role, `${role}@example.com`);
      db.prepare("INSERT INTO admin_memberships (user_id, mfa_required, created_at, updated_at) VALUES (?, 0, 1, 1)").run(role);
      db.prepare("INSERT INTO admin_membership_roles (user_id, role_id, assigned_at) VALUES (?, ?, 1)")
        .run(role, `admin_role_${role}`);
      const handle = createAdminHandler({ currentUser: () => ({ id: role }), currentSession: () => ({ id: role }) });
      const get = async (path) => {
        const request = new Request("http://localhost" + path);
        const response = await handle(request, new URL(request.url).pathname);
        assert.equal(response.status, role === "tool_manager" ? 403 : 200, path);
        return response.json();
      };
      const list = await get(listPath);
      const detail = await get(detailPath);
      const tasks = await get(taskPath);
      if (role === "tool_manager") return;

      assert.equal(list.total, 1);
      const [row] = list.users;
      assert.equal(row.id, "customer");
      assert.equal(detail.user.id, row.id);
      assert.equal("membershipCode" in row, billing);
      for (const field of ["membership", "fileQuota", "subscriptions", "invoices"]) {
        assert.equal(field in detail, billing, field);
      }
      assert.equal("membershipPlans" in detail, manage);
      if (manage) assert.ok(detail.membershipPlans.some(plan => plan.planId === "plan_pro"));
      if (billing) {
        assert.equal(row.membershipCode, "pro-monthly");
        assert.equal(detail.membership.code, row.membershipCode);
        assert.equal(detail.fileQuota.limit, 500);
        assert.equal(detail.subscriptions[0].provider, "test-provider");
        assert.equal(detail.invoices[0].amountPaid, 3225);
        assert.equal(detail.invoices[0].hostedUrl, "https://example.com/invoice-1");
      } else {
        assert.doesNotMatch(JSON.stringify([list, detail]), /invoice-1|test-provider|pro-monthly/);
      }
      assert.equal("credits" in row, credits);
      assert.equal("balance" in detail, credits);
      assert.equal("credits" in detail, credits);
      for (const task of [detail.tasks[0], tasks.tasks[0]]) {
        assert.equal(task.id, "task-1");
        assert.equal("creditCost" in task, credits);
        if (credits) assert.equal(task.creditCost, 27);
      }
      if (credits) {
        assert.equal(row.credits, 147);
        assert.equal(detail.balance, 147);
        assert.equal(detail.credits[0].id, "ledger-1");
      }
    });
  }
});
