// Start both reads together, but only a successful overview can publish its ranking.
// A slow or unavailable ranking must not block today's figures or reuse another period.
export async function loadDashboard(api, { days, withRanking, signal }, publish) {
  const ranking = withRanking
    ? api(`/api/admin/v1/analytics/tools?days=${days}`, { signal })
        .then(result => result?.meta?.windowDays === days ? result : null)
        .catch(() => null)
    : null;
  const command = await api(`/api/admin/v1/command-center?days=${days}`, { signal });
  if (signal.aborted) return;
  if (command?.windowDays !== days) throw new Error("DASHBOARD_PERIOD_MISMATCH");
  publish({ command });
  ranking?.then(result => {
    if (!signal.aborted) publish({ command, ranking: result });
  });
}
