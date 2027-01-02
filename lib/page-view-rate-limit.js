const rateLimitWindowMs = 10 * 60 * 1000;
const rateLimitMax = 100;
const pageViewsByAddress = new Map();

function allowPageView(address, now = Date.now()) {
  for (const [knownAddress, timestamps] of pageViewsByAddress) {
    if (timestamps.every((timestamp) => now - timestamp >= rateLimitWindowMs)) {
      pageViewsByAddress.delete(knownAddress);
    }
  }
  if (pageViewsByAddress.size >= 1000 && !pageViewsByAddress.has(address)) {
    pageViewsByAddress.delete(pageViewsByAddress.keys().next().value);
  }

  const recent = (pageViewsByAddress.get(address) || []).filter(
    (timestamp) => now - timestamp < rateLimitWindowMs,
  );
  if (recent.length >= rateLimitMax) {
    pageViewsByAddress.set(address, recent);
    return false;
  }
  recent.push(now);
  pageViewsByAddress.set(address, recent);
  return true;
}

module.exports = { allowPageView };
