const form = document.querySelector("#status-form");
const passwordInput = document.querySelector("#status-password");
const submitButton = document.querySelector("#check-status");
const statusMessage = document.querySelector("#status-message");
const results = document.querySelector("#status-results");
const analyticsPanel = document.querySelector("#analytics-panel");
const analyticsState = document.querySelector("#analytics-state");
const analyticsData = document.querySelector("#analytics-data");
const messageHistory = document.querySelector("#message-history");
const loadMoreButton = document.querySelector("#load-more-messages");
let dashboardPassword = "";

const translations = {
  en: {
    label: "Status-page password",
    button: "Check status",
    checking: "Checking live services…",
    unavailable: "Could not check status. Try again.",
    webhookReady: "Configured (not test-sent)",
    webhookMissing: "Not configured",
  },
  hi: {
    label: "Status page ka password",
    button: "Status check karein",
    checking: "Live services check ho rahi hain…",
    unavailable: "Status check nahi hua. Dobara try karein.",
    webhookReady: "Configured (test message nahi bheja)",
    webhookMissing: "Configured nahi hai",
  },
};

const language = navigator.language.toLowerCase().startsWith("hi") ? "hi" : "en";
const text = translations[language];
document.documentElement.lang = language;
document.querySelector('label[for="status-password"]').textContent = text.label;
submitButton.textContent = text.button;

function formatCheck(check) {
  const entry = document.createElement("article");
  entry.className = `service-check${check.ok ? " is-ok" : " is-issue"}`;

  const title = document.createElement("strong");
  title.textContent = check.label;
  const state = document.createElement("span");
  state.textContent = check.ok ? "Operational" : "Issue";
  const details = document.createElement("small");
  details.textContent = `${check.detail} · ${check.elapsedMs} ms`;
  entry.append(title, state, details);
  return entry;
}

function formatMessage(record) {
  const card = document.createElement("article");
  card.className = "message-record";

  const heading = document.createElement("div");
  heading.className = "message-record-heading";
  const sender = document.createElement("strong");
  sender.textContent = `Unverified · ${record.sender}`;
  const timestamp = document.createElement("time");
  timestamp.dateTime = record.created_at;
  timestamp.textContent = new Date(record.created_at).toLocaleString();
  heading.append(sender, timestamp);

  const metadata = document.createElement("p");
  metadata.textContent = [
    `Reason: ${record.reason}`,
    `Call time: ${record.call_time} (${record.time_zone})`,
    `Priority: ${record.urgent ? "Urgent" : "Normal"}`,
    `Receipt: ${record.receipt}`,
  ].join(" · ");

  const message = document.createElement("p");
  message.className = "message-record-content";
  message.textContent = record.message;
  card.append(heading, metadata, message);
  return card;
}

function renderAnalytics(body, append) {
  analyticsPanel.hidden = false;
  if (!body.analyticsConfigured) {
    analyticsState.textContent =
      "Analytics storage is not configured. Add SUPABASE_SERVICE_ROLE_KEY in Vercel Production.";
    analyticsData.hidden = true;
    return;
  }
  if (!body.analyticsAvailable || !body.analytics) {
    analyticsState.textContent = body.analyticsError || "Analytics storage is temporarily unavailable.";
    analyticsData.hidden = true;
    return;
  }

  const stats = body.analytics;
  analyticsState.textContent = "";
  analyticsData.hidden = false;
  document.querySelector("#views-30").textContent = String(stats.views30Days);
  document.querySelector("#views-today").textContent = String(stats.viewsToday);
  document.querySelector("#messages-30").textContent = String(stats.messages30Days);
  document.querySelector("#messages-today").textContent = String(stats.messagesToday);
  if (!append) messageHistory.replaceChildren();
  messageHistory.append(...stats.messages.map(formatMessage));
  loadMoreButton.hidden = !stats.hasMore;
  loadMoreButton.dataset.nextOffset = String(stats.messageOffset + stats.messages.length);
}

async function requestDashboard(messageOffset = 0, append = false) {
  statusMessage.textContent = text.checking;
  submitButton.disabled = true;
  loadMoreButton.disabled = true;
  try {
    const response = await fetch("/api/private-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ password: dashboardPassword, messageOffset }),
    });
    const body = await response.json();

    if (!response.ok) {
      statusMessage.textContent = body.error || text.unavailable;
      if (response.status === 401) dashboardPassword = "";
      return;
    }

    document.querySelector("#service-checks").replaceChildren(...body.checks.map(formatCheck));
    document.querySelector("#webhook-status").textContent = body.webhookConfigured
      ? text.webhookReady
      : text.webhookMissing;
    document.querySelector("#version").textContent =
      body.version === "unknown" ? body.version : body.version.slice(0, 7);
    document.querySelector("#checked-at").textContent = new Date(body.checkedAt).toLocaleString();
    statusMessage.textContent = "";
    results.hidden = false;
    renderAnalytics(body, append);
  } catch (error) {
    console.error("Could not check private website status:", error);
    statusMessage.textContent = text.unavailable;
  } finally {
    submitButton.disabled = false;
    loadMoreButton.disabled = false;
    passwordInput.value = "";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  dashboardPassword = passwordInput.value;
  results.hidden = true;
  analyticsPanel.hidden = true;
  messageHistory.replaceChildren();
  await requestDashboard();
  passwordInput.focus();
});

loadMoreButton.addEventListener("click", () => {
  const nextOffset = Number(loadMoreButton.dataset.nextOffset);
  if (dashboardPassword && Number.isInteger(nextOffset)) {
    void requestDashboard(nextOffset, true);
  }
});

window.addEventListener("pagehide", () => {
  dashboardPassword = "";
});
