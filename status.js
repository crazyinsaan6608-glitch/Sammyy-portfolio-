const form = document.querySelector("#status-form");
const passwordInput = document.querySelector("#status-password");
const submitButton = document.querySelector("#check-status");
const statusMessage = document.querySelector("#status-message");
const results = document.querySelector("#status-results");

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

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusMessage.textContent = text.checking;
  results.hidden = true;
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/private-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ password: passwordInput.value }),
    });
    const body = await response.json();

    if (!response.ok) {
      statusMessage.textContent = body.error || text.unavailable;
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
  } catch (error) {
    console.error("Could not check private website status:", error);
    statusMessage.textContent = text.unavailable;
  } finally {
    submitButton.disabled = false;
    passwordInput.value = "";
    passwordInput.focus();
  }
});
