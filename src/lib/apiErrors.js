/** True when Base44 / upstream is throttling us. */
export function isRateLimited(err) {
  if (!err) return false;
  const status =
    err.status ?? err.statusCode ?? err.response?.status ?? err.code;
  if (Number(status) === 429) return true;
  const msg = String(err.message || err || "").toLowerCase();
  return (
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("429") ||
    msg.includes("throttl")
  );
}

export function friendlyDeskError(err) {
  if (isRateLimited(err)) {
    return "Sync paused — API rate limit. Showing last good data.";
  }
  return err?.message || "Failed to load live desk data";
}
