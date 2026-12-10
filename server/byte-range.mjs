export function requestedByteRange(value, totalBytes) {
  const range = String(value || "").trim();
  if (!range) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2]) || totalBytes <= 0) return false;

  if (!match[1]) {
    const length = Number(match[2]);
    if (!Number.isSafeInteger(length) || length <= 0) return false;
    return { start: Math.max(0, totalBytes - length), end: totalBytes - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : totalBytes - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
    start >= totalBytes || end < start) return false;
  return { start, end: Math.min(end, totalBytes - 1) };
}
