const { performance } = require("node:perf_hooks");

const publicSiteUrl = "https://sammyy-call-ten.vercel.app";
const probeTimeoutMs = 1200;

function probeUrl(path) {
  return new URL(path, publicSiteUrl);
}

function buildQrUrl() {
  const shareUrl = new URL("/", publicSiteUrl);
  shareUrl.searchParams.set("reason", "call-back");
  shareUrl.searchParams.set("callTime", "anytime");
  shareUrl.searchParams.set("urgent", "false");
  shareUrl.searchParams.set("lang", "en");

  const qrUrl = probeUrl("/api/qr");
  qrUrl.searchParams.set("data", shareUrl.toString());
  return qrUrl;
}

async function checkEndpoint(fetchImpl, { label, url, expectedType }) {
  const startedAt = performance.now();
  try {
    const response = await fetchImpl(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(probeTimeoutMs),
    });
    const contentType = response.headers.get("content-type") || "";
    const valid = response.ok && (!expectedType || contentType.includes(expectedType));
    return {
      label,
      ok: valid,
      detail: valid ? `HTTP ${response.status}` : `HTTP ${response.status} · ${contentType || "unexpected response"}`,
      elapsedMs: Math.round(performance.now() - startedAt),
    };
  } catch (error) {
    return {
      label,
      ok: false,
      detail: error.name === "TimeoutError" ? "timed out" : "unreachable",
      elapsedMs: Math.round(performance.now() - startedAt),
    };
  }
}

async function getWebsiteStatus(environment = process.env, fetchImpl = fetch) {
  const checks = await Promise.all([
    checkEndpoint(fetchImpl, { label: "Website", url: probeUrl("/") }),
    checkEndpoint(fetchImpl, {
      label: "PWA manifest",
      url: probeUrl("/app.webmanifest"),
      expectedType: "manifest+json",
    }),
    checkEndpoint(fetchImpl, {
      label: "Offline app shell",
      url: probeUrl("/service-worker.js"),
      expectedType: "javascript",
    }),
    checkEndpoint(fetchImpl, {
      label: "QR generator",
      url: buildQrUrl(),
      expectedType: "image/svg+xml",
    }),
  ]);
  const version = environment.VERCEL_GIT_COMMIT_SHA || environment.COMMIT_REF || "unknown";

  const lines = [
    "**Quick Call · Website status**",
    ...checks.map(
      ({ label, ok, detail, elapsedMs }) =>
        `${ok ? "✅" : "❌"} ${label}: ${ok ? "OK" : "ISSUE"} · ${detail} · ${elapsedMs} ms`,
    ),
    `📨 Discord delivery: ${environment.DISCORD_WEBHOOK_URL ? "webhook configured (not test-sent)" : "webhook not configured"}`,
    `🚀 Version: ${version === "unknown" ? version : version.slice(0, 7)}`,
    `🕒 Checked: <t:${Math.floor(Date.now() / 1000)}:F>`,
  ];

  return { content: lines.join("\n"), checks };
}

async function getWebsitePing(fetchImpl = fetch) {
  const check = await checkEndpoint(fetchImpl, {
    label: "Website",
    url: probeUrl("/"),
  });
  const line = check.ok
    ? `✅ Quick Call is up · ${check.detail} · ${check.elapsedMs} ms`
    : `❌ Quick Call is having trouble · ${check.detail} · ${check.elapsedMs} ms`;
  return {
    content: `${line}\n🔗 ${publicSiteUrl}`,
    check,
  };
}

module.exports = { getWebsitePing, getWebsiteStatus, publicSiteUrl };
