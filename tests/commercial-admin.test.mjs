import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const dataDirectory = await mkdtemp(join(tmpdir(), "oneshowtools-admin-"));
process.env.DATA_DIR = dataDirectory;
process.env.APP_URL = "http://localhost";
process.env.REGISTRATION_ENABLED = "true";
process.env.ALLOW_DEV_EMAIL_DELIVERY = "true";
process.env.ACCOUNT_DELETION_ENABLED = "false";
process.env.ADMIN_MFA_ENFORCED = "false";
process.env.ADMIN_MFA_ENCRYPTION_KEY = "test-commercial-admin-encryption-key";
process.env.MODEL_CREDENTIAL_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.ADMIN_CREDIT_APPROVAL_THRESHOLD = "1000";
process.env.SMS_PHONE_HASH_KEY = "commercial-admin-phone-identity-test-key";

const { handleApi } = await import(`../server/api.mjs?admin=${Date.now()}`);
const { db } = await import("../server/database.mjs");

const request = (path, options = {}) => new Request(`http://localhost${path}`, options);
const jsonRequest = (path, data, options = {}) => request(path, {
  method: options.method || "POST",
  headers: { "content-type": "application/json", ...(options.headers || {}) },
  body: JSON.stringify(data),
});
const authenticated = (path, cookie, options = {}) => request(path, {
  ...options,
  headers: { cookie, ...(options.headers || {}) },
});
const authenticatedJson = (path, cookie, data, options = {}) => authenticated(path, cookie, {
  method: options.method || "POST",
  headers: { "content-type": "application/json", ...(options.headers || {}) },
  body: JSON.stringify(data),
});
const latestToken = () => {
  const message = db.prepare("SELECT text FROM email_outbox WHERE kind = 'verify' ORDER BY created_at DESC LIMIT 1").get();
  return new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get("token");
};
const createVerifiedUser = async (email, name) => {
  await handleApi(jsonRequest("/api/auth/register", { email, name, password: "StrongAdminPass123!", locale: "en", legalAccepted: true, termsVersion: "2026-08-24", privacyVersion: "2026-08-24" }));
  await handleApi(request(`/api/auth/verify?token=${latestToken()}`));
  const login = await handleApi(jsonRequest("/api/auth/login", { email, password: "StrongAdminPass123!" }));
  return {
    id: db.prepare("SELECT id FROM users WHERE email = ?").get(email).id,
    cookie: login.headers.get("set-cookie").split(";")[0],
  };
};
const base32Decode = (value) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = value.split("").map((character) => alphabet.indexOf(character).toString(2).padStart(5, "0")).join("");
  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) bytes.push(parseInt(bits.slice(index, index + 8), 2));
  return Buffer.from(bytes);
};
const totp = (secret) => {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac("sha1", base32Decode(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
};

test("commercial admin enforces roles, MFA, idempotency, approvals, and audit redaction", async (t) => {
  const superEmail = `owner-${Date.now()}@example.com`;
  process.env.ADMIN_EMAILS = superEmail;
  const owner = await createVerifiedUser(superEmail, "Owner");
  const customer = await createVerifiedUser(`customer-${Date.now()}@example.com`, "Customer");
  const support = await createVerifiedUser(`support-${Date.now()}@example.com`, "Support");
  const finance = await createVerifiedUser(`finance-${Date.now()}@example.com`, "Finance");
  const invited = await createVerifiedUser(`operator-${Date.now()}@example.com`, "Operator");
  const phoneAdministratorId = randomUUID();
  const phone = "+8613900012345";
  const phoneHash = createHmac("sha256", process.env.SMS_PHONE_HASH_KEY).update(phone).digest("hex");
  const phoneCreatedAt = Date.now();
  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, locale, email_verified, status, created_at, updated_at)
    VALUES (?, 'Mobile Owner', ?, 'sms-only-account', 'zh-CN', 0, 'active', ?, ?)
  `).run(phoneAdministratorId, `phone-${phoneHash.slice(0, 32)}@phone.oneshowtools.invalid`, phoneCreatedAt, phoneCreatedAt);
  db.prepare(`
    INSERT INTO user_phone_identities
    (user_id, phone_hash, phone_last4, country_code, verified_at, created_at, updated_at)
    VALUES (?, ?, '2345', '+86', ?, ?, ?)
  `).run(phoneAdministratorId, phoneHash, phoneCreatedAt, phoneCreatedAt, phoneCreatedAt);

  const ownerSession = await handleApi(authenticated("/api/admin/v1/session", owner.cookie));
  assert.equal(ownerSession.status, 200);
  assert.deepEqual((await ownerSession.json()).roles, ["super_admin"]);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url) === "https://api.dataforseo.com/v3/appendix/user_data") {
      assert.match(options.headers.authorization, /^Basic /);
      return new Response(JSON.stringify({ tasks: [{ status_code: 20000, result: [{ money: { balance: 1, currency: "USD" } }] }] }), { status: 200 });
    }
    return originalFetch(url, options);
  };
  try {
    assert.equal((await handleApi(authenticated("/api/admin/v1/seo-provider", owner.cookie))).status, 200);
    const testedProvider = await handleApi(authenticatedJson("/api/admin/v1/seo-provider/test", owner.cookie, {
      login: "admin@example.com", password: "seo-provider-secret",
    }));
    assert.equal(testedProvider.status, 200);
    assert.equal((await testedProvider.json()).status, "healthy");
    const savedProvider = await handleApi(authenticatedJson("/api/admin/v1/seo-provider", owner.cookie, {
      login: "admin@example.com", password: "seo-provider-secret", reason: "Enable production SEO metrics",
    }, { method: "PUT" }));
    assert.equal(savedProvider.status, 200);
    assert.doesNotMatch(JSON.stringify(await savedProvider.json()), /seo-provider-secret/);
    const redactedProvider = await handleApi(authenticated("/api/admin/v1/seo-provider", owner.cookie));
    assert.doesNotMatch(JSON.stringify(await redactedProvider.json()), /seo-provider-secret|admin@example\.com/);
  } finally {
    globalThis.fetch = originalFetch;
  }

  const timestamp = Date.now();
  for (const [user, role] of [[support, "support"], [finance, "finance"]]) {
    db.prepare(`
      INSERT INTO admin_memberships
      (user_id, status, mfa_required, version, created_by, created_at, updated_at)
      VALUES (?, 'active', 1, 1, ?, ?, ?)
    `).run(user.id, owner.id, timestamp, timestamp);
    db.prepare(`
      INSERT INTO admin_membership_roles (user_id, role_id, assigned_by, assigned_at)
      VALUES (?, ?, ?, ?)
    `).run(user.id, `admin_role_${role}`, owner.id, timestamp);
  }

  assert.equal((await handleApi(authenticated("/api/admin/v1/users", support.cookie))).status, 200);
  assert.equal((await handleApi(authenticated("/api/admin/v1/administrators", support.cookie))).status, 403);
  assert.equal((await handleApi(authenticated("/api/admin/v1/analytics/tools", support.cookie))).status, 403);
  assert.equal((await handleApi(authenticated("/api/admin/v1/command-center", customer.cookie))).status, 403);
  assert.equal(
    (await handleApi(authenticatedJson(`/api/admin/v1/tools/tool_polish/lifecycle`, support.cookie, {
      state: "maintenance", reason: "unauthorized test",
    }))).status,
    403,
  );

  const invitedEmail = db.prepare("SELECT email FROM users WHERE id = ?").get(invited.id).email;
  const createAdministrator = await handleApi(authenticatedJson("/api/admin/v1/administrators", owner.cookie, {
    email: invitedEmail, role: "operations", reason: "Expand the operations team",
  }));
  assert.equal(createAdministrator.status, 201);
  assert.deepEqual(
    (await handleApi(authenticated("/api/admin/v1/session", invited.cookie)).then((response) => response.json())).roles,
    ["operations"],
  );
  assert.equal((await handleApi(authenticatedJson("/api/admin/v1/administrators", owner.cookie, {
    email: invitedEmail, role: "operations", reason: "Duplicate test",
  }))).status, 409);
  const createPhoneAdministrator = await handleApi(authenticatedJson("/api/admin/v1/administrators", owner.cookie, {
    identifier: "139 0001 2345", role: "super_admin", reason: "Authorize verified mobile owner",
  }));
  assert.equal(createPhoneAdministrator.status, 201);
  assert.deepEqual((await createPhoneAdministrator.json()).administrator, {
    userId: phoneAdministratorId, identityType: "phone", identity: "+86 **** 2345", role: "super_admin", status: "active",
  });
  const administratorsResponse = await handleApi(authenticated("/api/admin/v1/administrators", owner.cookie));
  const phoneAdministrator = (await administratorsResponse.json()).administrators.find(({ userId }) => userId === phoneAdministratorId);
  assert.equal(phoneAdministrator.email, null);
  assert.equal(phoneAdministrator.phone, "+86 **** 2345");
  assert.deepEqual(phoneAdministrator.roles, ["super_admin"]);
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/administrators/${phoneAdministratorId}/role`, owner.cookie, {
    role: "operations", reason: "Validate mobile administrator role changes",
  }))).status, 200);
  assert.equal((await handleApi(authenticatedJson("/api/admin/v1/administrators", owner.cookie, {
    identifier: "13800138000", role: "super_admin", reason: "Unknown mobile account",
  }))).status, 404);
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/administrators/${owner.id}/status`, owner.cookie, {
    status: "suspended", reason: "Self lockout test",
  }))).status, 409);
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/administrators/${invited.id}/role`, owner.cookie, {
    role: "support", reason: "Move to customer support",
  }))).status, 200);
  assert.deepEqual(
    (await handleApi(authenticated("/api/admin/v1/session", invited.cookie)).then((response) => response.json())).roles,
    ["support"],
  );
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/administrators/${invited.id}/status`, owner.cookie, {
    status: "suspended", reason: "Temporary access suspension",
  }))).status, 200);
  assert.equal((await handleApi(authenticated("/api/admin/v1/session", invited.cookie))).status, 401);
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/administrators/${invited.id}/status`, owner.cookie, {
    status: "active", reason: "Access review completed",
  }))).status, 200);

  const adjustmentHeaders = { "idempotency-key": "admin-adjustment-small-1" };
  const smallAdjustment = await handleApi(authenticatedJson(`/api/admin/v1/users/${customer.id}/credits`, support.cookie, {
    amount: 25, reasonCode: "customer_support", note: "Support goodwill credit",
  }, { headers: adjustmentHeaders }));
  assert.equal(smallAdjustment.status, 201);
  const firstAdjustment = await smallAdjustment.json();
  const replay = await handleApi(authenticatedJson(`/api/admin/v1/users/${customer.id}/credits`, support.cookie, {
    amount: 25, reasonCode: "customer_support", note: "Support goodwill credit",
  }, { headers: adjustmentHeaders }));
  assert.deepEqual(await replay.json(), firstAdjustment);
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM credit_ledger WHERE reference_id = ?").get("admin-adjustment-small-1").count,
    1,
  );
  assert.equal(
    db.prepare("SELECT balance_after - balance_before AS delta FROM credit_ledger_metadata WHERE ledger_id = ?")
      .get(firstAdjustment.ledgerId).delta,
    25,
  );

  const largeAdjustment = await handleApi(authenticatedJson(`/api/admin/v1/users/${customer.id}/credits`, support.cookie, {
    amount: 2500, reasonCode: "service_compensation", note: "Extended service incident",
  }, { headers: { "idempotency-key": "admin-adjustment-large-1" } }));
  assert.equal(largeAdjustment.status, 202);
  const approvalId = (await largeAdjustment.json()).approvalId;
  assert.ok(approvalId);
  const approved = await handleApi(authenticatedJson(`/api/admin/v1/approvals/${approvalId}/approve`, finance.cookie, {}));
  assert.equal(approved.status, 200);

  assert.equal(
    (await handleApi(authenticatedJson("/api/admin/v1/tools/tool_polish/lifecycle", owner.cookie, {
      state: "maintenance", reason: "planned maintenance",
    }))).status,
    200,
  );

  const testingTool = db.prepare("SELECT id FROM tools WHERE slug = 'ai-writer'").get();
  assert.equal(
    (await handleApi(authenticatedJson(`/api/admin/v1/tools/${testingTool.id}/lifecycle`, owner.cookie, {
      state: "testing", reason: "Private administrator acceptance test",
    }))).status,
    200,
  );
  assert.equal(
    (await handleApi(authenticatedJson(`/api/admin/v1/tools/${testingTool.id}`, owner.cookie, {
      creditCost: 12, reason: "Configure pricing during acceptance testing",
    }, { method: "PATCH" }))).status,
    200,
  );
  assert.equal(
    db.prepare("SELECT lifecycle_state FROM tool_versions WHERE tool_id = ? ORDER BY version DESC LIMIT 1").get(testingTool.id).lifecycle_state,
    "testing",
  );
  const publicStorefront = await handleApi(request("/api/tools"));
  assert.equal((await publicStorefront.json()).tools.some((tool) => tool.slug === "ai-writer"), false);
  const administratorStorefront = await handleApi(authenticated("/api/tools", owner.cookie));
  const administratorTestingTool = (await administratorStorefront.json()).tools.find((tool) => tool.slug === "ai-writer");
  assert.equal(administratorTestingTool.publicationState, "testing");
  assert.equal((await handleApi(request("/api/writing/catalog"))).status, 404);
  assert.equal((await handleApi(authenticated("/api/writing/catalog", owner.cookie))).status, 200);

  const featuredTools = db.prepare("SELECT id, slug FROM tools WHERE active = 1 ORDER BY slug LIMIT 3").all();
  const featuredPlacement = await handleApi(authenticatedJson("/api/admin/v1/tools/featured-placement", owner.cookie, {
    toolIds: featuredTools.map((tool) => tool.id), reason: "Schedule the commercial marketplace placement",
  }, { method: "PUT" }));
  assert.equal(featuredPlacement.status, 200);
  const featuredStorefront = await (await handleApi(request("/api/tools"))).json();
  assert.deepEqual(
    featuredStorefront.tools.filter((tool) => tool.featuredRank).sort((a, b) => a.featuredRank - b.featuredRank).map((tool) => tool.slug),
    featuredTools.map((tool) => tool.slug),
  );
  assert.equal((await handleApi(authenticatedJson("/api/admin/v1/tools/featured-placement", support.cookie, {
    toolIds: [], reason: "Unauthorized placement change",
  }, { method: "PUT" }))).status, 403);

  const publishedTool = db.prepare("SELECT id, slug FROM tools WHERE active = 1 ORDER BY slug LIMIT 1").get();
  assert.ok(publishedTool);
  const brandingForm = new FormData();
  brandingForm.set("reason", "Create a distinct commercial product identity");
  brandingForm.set("iconColor", "#123456");
  brandingForm.set("iconBackground", "#EEF2FF");
  brandingForm.set("icon", new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMwTvv/H4QZYAwAV1QKXcAZOnAAAAAASUVORK5CYII=", "base64")], "product.png", { type: "image/png" }));
  const branded = await handleApi(authenticated(`/api/admin/v1/tools/${publishedTool.id}/branding`, owner.cookie, {
    method: "PUT", body: brandingForm,
  }));
  assert.equal(branded.status, 200);
  const brandedBody = await branded.json();
  assert.equal(brandedBody.branding.iconColor, "#123456");
  assert.match(brandedBody.branding.iconUrl, new RegExp(`/api/tools/${publishedTool.slug}/icon\\?v=`));
  assert.equal(/objectKey|storageName|storage_provider/.test(JSON.stringify(brandedBody)), false);
  const publicTools = await handleApi(request("/api/tools"));
  const publicTool = (await publicTools.json()).tools.find((tool) => tool.id === publishedTool.id);
  assert.equal(publicTool.iconBackground, "#EEF2FF");
  const analytics = await handleApi(authenticated("/api/admin/v1/analytics/tools", owner.cookie));
  assert.equal(analytics.status, 200);
  const analyticsTool = (await analytics.json()).tools.find((tool) => tool.id === publishedTool.id);
  for (const field of ["icon", "iconColor", "iconBackground", "iconUrl"]) {
    assert.equal(analyticsTool[field], publicTool[field], field);
  }
  assert.doesNotMatch(JSON.stringify(analyticsTool), /object_?key|storage_?(name|provider)/i);
  const publicIcon = await handleApi(request(publicTool.iconUrl));
  assert.equal(publicIcon.status, 200);
  assert.equal(publicIcon.headers.get("content-type"), "image/webp");
  assert.equal(Buffer.from(await publicIcon.arrayBuffer()).subarray(0, 4).toString("ascii"), "RIFF");
  const unauthorizedBranding = new FormData();
  unauthorizedBranding.set("reason", "Unauthorized branding change");
  assert.equal((await handleApi(authenticated(`/api/admin/v1/tools/${publishedTool.id}/branding`, support.cookie, {
    method: "PUT", body: unauthorizedBranding,
  }))).status, 403);
  const resetBranding = await handleApi(authenticatedJson(`/api/admin/v1/tools/${publishedTool.id}/branding`, owner.cookie, {
    reason: "Return to the default product identity",
  }, { method: "DELETE" }));
  assert.equal(resetBranding.status, 200);
  assert.equal((await resetBranding.json()).branding.iconUrl, null);

  process.env.ADMIN_MFA_ENFORCED = "true";
  const mfaBlocked = await handleApi(authenticated("/api/admin/v1/overview", owner.cookie));
  assert.equal(mfaBlocked.status, 428);
  assert.equal((await mfaBlocked.json()).error.code, "ADMIN_MFA_ENROLLMENT_REQUIRED");
  const enrollment = await handleApi(authenticatedJson("/api/admin/v1/mfa/enroll", owner.cookie, {}));
  assert.equal(enrollment.status, 201);
  const enrollmentBody = await enrollment.json();
  const activation = await handleApi(authenticatedJson("/api/admin/v1/mfa/activate", owner.cookie, {
    factorId: enrollmentBody.factorId,
    code: totp(enrollmentBody.secret),
  }));
  assert.equal(activation.status, 200);
  assert.equal((await activation.json()).recoveryCodes.length, 8);
  assert.equal((await handleApi(authenticated("/api/admin/v1/overview", owner.cookie))).status, 200);
  const unifiedModels = await handleApi(authenticated("/api/admin/v1/platform-models", owner.cookie));
  assert.equal(unifiedModels.status, 200);
  const unifiedModelsBody = await unifiedModels.json();
  assert.equal(Array.isArray(unifiedModelsBody.models), true);
  assert.equal(unifiedModelsBody.music.configured, false);
  assert.equal(/key_ciphertext|key_iv|key_tag/i.test(JSON.stringify(unifiedModelsBody)), false);
  for (const path of [
    "/api/admin/v1/command-center",
    "/api/admin/v1/credits/ledger",
    "/api/admin/v1/finance",
    "/api/admin/v1/analytics/tools",
    "/api/admin/v1/infrastructure/overview",
  ]) {
    const response = await handleApi(authenticated(path, owner.cookie));
    assert.equal(response.status, 200, path);
    assert.equal(/password_hash|secret_encrypted|token_hash|key_ciphertext/i.test(JSON.stringify(await response.json())), false);
  }
  process.env.ADMIN_MFA_ENFORCED = "false";
  assert.equal((await handleApi(authenticated("/api/admin/v1/finance", support.cookie))).status, 403);
  assert.equal((await handleApi(authenticated("/api/admin/v1/infrastructure/overview", finance.cookie))).status, 403);
  process.env.ADMIN_MFA_ENFORCED = "false";

  const assignMembership = await handleApi(authenticatedJson(`/api/admin/v1/users/${customer.id}/membership`, owner.cookie, {
    planId: "plan_pro", expiresAt: Date.now() + 30 * 86400000, reason: "Commercial account upgrade",
  }));
  assert.equal(assignMembership.status, 200);
  assert.equal((await assignMembership.json()).membership.code, "pro-monthly");
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/users/${customer.id}/membership`, support.cookie, {
    planId: "plan_max", reason: "Unauthorized membership change",
  }))).status, 403);

  const customerDetail = await handleApi(authenticated(`/api/admin/v1/users/${customer.id}`, owner.cookie));
  const customerDetailBody = await customerDetail.json();
  assert.equal(customerDetailBody.membership.code, "pro-monthly");
  assert.equal(customerDetailBody.fileQuota.limit, 500);
  const configurableTool = db.prepare("SELECT id FROM tools ORDER BY id LIMIT 1").get();
  const makeToolFree = await handleApi(authenticatedJson(`/api/admin/v1/tools/${configurableTool.id}`, owner.cookie, {
    creditCost: 0, reason: "No-token utility should be free",
  }, { method: "PATCH" }));
  assert.equal(makeToolFree.status, 200);
  assert.equal(db.prepare("SELECT credit_cost FROM tools WHERE id = ?").get(configurableTool.id).credit_cost, 0);
  assert.equal((await handleApi(authenticatedJson(`/api/admin/v1/tools/${configurableTool.id}`, support.cookie, {
    creditCost: 10, reason: "Unauthorized pricing change",
  }, { method: "PATCH" }))).status, 403);
  const serialized = JSON.stringify(customerDetailBody);
  assert.equal(/password_hash|secret_encrypted|token_hash/i.test(serialized), false);
  const auditResponse = await handleApi(authenticated("/api/admin/v1/audit", owner.cookie));
  assert.equal(auditResponse.status, 200);
  assert.equal(/StrongAdminPass|secret_encrypted|password_hash/.test(JSON.stringify(await auditResponse.json())), false);

  await t.test("command center reports rolling UTC task days and lifetime payments by currency", async () => {
    const load = async (days) => {
      const response = await handleApi(authenticated(`/api/admin/v1/command-center?days=${days}`, support.cookie));
      assert.equal(response.status, 200);
      return response.json();
    };
    const empty = await load(7);
    assert.deepEqual(empty.taskTrends, []);
    assert.deepEqual(empty.paymentsByCurrency, []);
    assert.deepEqual(empty.toolUsage, { executions: 0, completed: 0, failed: 0 });

    const dayMs = 86400000;
    const today = Math.floor(Date.now() / dayMs) * dayMs;
    const at = (daysAgo) => today - daysAgo * dayMs + 23 * 3600000;
    const day = (daysAgo) => new Date(at(daysAgo)).toISOString().slice(0, 10);
    const insertTask = db.prepare(`
      INSERT INTO tasks (id, user_id, tool_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const [age, status] of [[1, "completed"], [1, "waiting_for_runtime"], [8, "failed"],
      [31, "cancelled"], [31, "completed"], [91, "completed"]]) {
      insertTask.run(randomUUID(), customer.id, publishedTool.id, status, at(age), at(age));
    }
    const insertOrder = db.prepare(`
      INSERT INTO commercial_orders (id, user_id, kind, status, amount_minor, currency, idempotency_key, created_at, updated_at)
      VALUES (?, ?, 'credits', ?, ?, ?, ?, ?, ?)
    `);
    for (const [age, status, amount, currency] of [[91, "paid", 100, "cny"], [1, "paid", 250, "CNY"],
      [8, "paid", 75, "usd"], [1, "pending", 500, "USD"]]) {
      insertOrder.run(randomUUID(), customer.id, status, amount, currency, randomUUID(), at(age), at(age));
    }
    const trends = [
      { day: day(31), executions: 2, completed: 1 },
      { day: day(8), executions: 1, completed: 0 },
      { day: day(1), executions: 2, completed: 1 },
    ];
    for (const [days, rows, executions, completed, failed] of [[7, 1, 2, 1, 1], [30, 2, 3, 1, 2], [90, 3, 5, 2, 2]]) {
      const result = await load(days);
      assert.equal(result.windowDays, days);
      assert.deepEqual(result.taskTrends, trends.slice(-rows));
      assert.deepEqual(result.toolUsage, { executions, completed, failed });
      assert.equal(result.metrics.tasks, 6);
      assert.equal(result.metrics.recentTasks, executions);
      assert.equal(result.metrics.failedTasks, failed);
      assert.equal(result.metrics.paymentVolumeMinor, 425);
      assert.deepEqual(result.paymentsByCurrency, [
        { currency: "CNY", amountMinor: 350 }, { currency: "USD", amountMinor: 75 },
      ]);
    }
  });
});

test.after(async () => {
  delete process.env.ADMIN_EMAILS;
  delete process.env.ADMIN_MFA_ENFORCED;
  await rm(dataDirectory, { recursive: true, force: true });
});
