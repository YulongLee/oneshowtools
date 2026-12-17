import assert from "node:assert/strict";
import test from "node:test";
import { loadDashboard } from "../src/admin-dashboard.mjs";

function request(days = 7, withRanking = true) {
  const controller = new AbortController();
  const calls = [];
  const frames = [];
  let dashboard, ranking;
  const api = (url, { signal }) => {
    assert.equal(signal, controller.signal);
    calls.push(url);
    return new Promise((resolve, reject) => {
      if (url === `/api/admin/v1/command-center?days=${days}`) dashboard = { resolve, reject };
      else if (url === `/api/admin/v1/analytics/tools?days=${days}`) ranking = { resolve, reject };
      else throw new Error("Unexpected request " + url);
    });
  };
  const loading = loadDashboard(api, { days, withRanking, signal: controller.signal }, frame => frames.push(frame));
  return { dashboard, ranking, frames, calls, controller, loading };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
const command = { windowDays: 7 };
const result = { meta: { windowDays: 7 }, tools: [] };

test("a fast ranking never replaces the current period on overview failure", async () => {
  const q = request();
  q.ranking.resolve(result);
  await flush();
  assert.deepEqual(q.frames, []);
  q.dashboard.reject(new Error("offline"));
  await assert.rejects(q.loading, /offline/);
  assert.deepEqual(q.frames, []);
});

test("a slow ranking does not block the overview and cannot overwrite a newer period", async () => {
  const q = request();
  q.dashboard.resolve(command);
  await q.loading;
  assert.deepEqual(q.frames, [{ command }]);
  q.controller.abort();
  q.ranking.resolve(result);
  await flush();
  assert.deepEqual(q.frames, [{ command }]);
});

test("a ranking is displayed only when it matches the loaded period", async () => {
  for (const value of [result, { meta: { windowDays: 30 } }, new Error("offline")]) {
    const q = request();
    if (value instanceof Error) q.ranking.reject(value);
    else q.ranking.resolve(value);
    q.dashboard.resolve(command);
    await q.loading;
    await flush();
    assert.deepEqual(q.frames.at(-1), { command, ranking: value === result ? result : null });
  }
  const q = request(90);
  q.ranking.resolve(result);
  q.dashboard.resolve(command);
  await assert.rejects(q.loading, /PERIOD_MISMATCH/);
  assert.deepEqual(q.frames, []);
});

test("an aborted overview or a missing analytics permission never exposes ranking data", async () => {
  for (const cancel of [true, false]) {
    const q = request(7, false);
    if (cancel) q.controller.abort();
    q.dashboard.resolve(command);
    await q.loading;
    assert.deepEqual(q.calls, ["/api/admin/v1/command-center?days=7"]);
    assert.deepEqual(q.frames, cancel ? [] : [{ command }]);
  }
});
