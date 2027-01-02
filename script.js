const recipientButtons = [...document.querySelectorAll(".recipient")];
const senderInput = document.querySelector("#sender");
const messageInput = document.querySelector("#message");
const sendButton = document.querySelector("#send");
const form = document.querySelector("#message-form");
const status = document.querySelector("#status");
const terminal = document.querySelector(".terminal");
const charCount = document.querySelector("#char-count");
const clearMessageButton = document.querySelector("#clear-message");
const previewDialog = document.querySelector("#preview-dialog");
const previewSender = document.querySelector("#preview-sender");
const previewMessage = document.querySelector("#preview-message");
const editMessageButton = document.querySelector("#edit-message");
const confirmSendButton = document.querySelector("#confirm-send");
const themeToggle = document.querySelector("#theme-toggle");
const themeLabel = document.querySelector("#theme-label");
const soundToggle = document.querySelector("#sound-toggle");
const mascotButton = document.querySelector("#mascot-button");
const mascotNote = document.querySelector("#mascot-note");
const authGate = document.querySelector("#auth-gate");
const authSessionPanel = document.querySelector("#auth-session");
const authIdentity = document.querySelector("#auth-identity");
const authStatus = document.querySelector("#auth-status");
const providerButtons = [...document.querySelectorAll(".auth-provider")];
const guestSignInButton = document.querySelector("#guest-sign-in");
const signOutButton = document.querySelector("#sign-out");
const senderLabel = document.querySelector("#sender-label");

let selectedRecipient = null;
let statusTimer;
let mascotNoteTimer;
let audioContext;
let mascotNoteIndex = -1;
let supabaseClient;
let currentSession = null;

const dailyAccents = ["gold", "rose", "sage", "ocean", "violet"];
const mascotMessages = [
  "You’ve got this! Sending a cosmic high-five ✨",
  "Tiny buddy says: go make someone’s day 🌟",
  "A little hello from the stars ☄️",
  "You’re doing great. Keep shining 💫",
];

function restoreState() {
  const now = new Date();
  const localDay = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
  );
  document.documentElement.dataset.accent = dailyAccents[localDay % dailyAccents.length];
  if (localStorage.getItem("quick_call_theme") === "light") {
    document.documentElement.dataset.theme = "light";
  }
  soundToggle.checked = localStorage.getItem("quick_call_sound") === "on";
  updateThemeButton();
  selectRecipient("Sammyy (Samar)");
  updateForm();
  void initializeAuth();
}

function selectRecipient(name) {
  const button = recipientButtons.find((item) => item.dataset.recipient === name);
  if (!button) return;

  selectedRecipient = name;
  recipientButtons.forEach((item) => {
    const active = item === button;
    item.classList.toggle("active", active);
    item.setAttribute("aria-checked", String(active));
  });

  localStorage.setItem("destiny_recipient", name);
  updateForm();
}

function updateForm() {
  charCount.textContent = `${messageInput.value.length} / ${messageInput.maxLength}`;
  const isGuest = currentSession?.user?.is_anonymous === true;
  sendButton.disabled =
    !selectedRecipient ||
    !currentSession ||
    (isGuest && senderInput.value.trim().length === 0) ||
    messageInput.value.trim().length === 0;
}

function updateThemeButton() {
  const isLight = document.documentElement.dataset.theme === "light";
  themeLabel.textContent = isLight ? "Dark mode" : "Light mode";
  themeToggle.setAttribute(
    "aria-label",
    `Switch to ${isLight ? "dark" : "light"} theme`,
  );
}

function setStatus(text, type = "") {
  window.clearTimeout(statusTimer);
  status.textContent = text;
  status.className = `status ${type}`.trim();
}

function playSuccessSound() {
  if (!soundToggle.checked || !audioContext || audioContext.state !== "running") return;

  const startTime = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(660, startTime);
  oscillator.frequency.setValueAtTime(880, startTime + 0.11);
  volume.gain.setValueAtTime(0.0001, startTime);
  volume.gain.exponentialRampToValueAtTime(0.055, startTime + 0.025);
  volume.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.32);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + 0.34);
}

function setAuthStatus(text, isError = false) {
  authStatus.textContent = text;
  authStatus.classList.toggle("error", isError);
}

function setAuthOptionsEnabled(enabled) {
  providerButtons.forEach((button) => {
    button.disabled = !enabled;
  });
  guestSignInButton.disabled = !enabled;
}

function applySession(session) {
  const user = session?.user;
  const isGuest = user?.is_anonymous === true;
  const provider = user?.app_metadata?.provider || user?.identities?.[0]?.provider;
  const providerNames = {
    google: "Google",
    github: "GitHub",
    discord: "Discord",
  };

  if (!session) {
    currentSession = null;
    authGate.hidden = false;
    authSessionPanel.hidden = true;
    terminal.hidden = true;
    senderInput.value = "";
    senderInput.readOnly = false;
    senderLabel.textContent = "Your guest name";
    updateForm();
    return;
  }

  if (!isGuest && !Object.hasOwn(providerNames, provider)) {
    currentSession = null;
    authGate.hidden = true;
    authSessionPanel.hidden = false;
    terminal.hidden = true;
    authIdentity.textContent =
      "Unsupported sign-in. Please sign out and choose Google, GitHub, Discord, or guest.";
    updateForm();
    return;
  }

  currentSession = session;
  authGate.hidden = true;
  authSessionPanel.hidden = false;
  terminal.hidden = false;

  if (isGuest) {
    authIdentity.textContent = "Guest session · unverified";
    senderInput.value = localStorage.getItem("destiny_guest_name") || "";
    senderInput.readOnly = false;
    senderInput.placeholder = "Name to show in Discord...";
    senderLabel.textContent = "Your guest name";
  } else {
    const metadata = user.user_metadata || {};
    const displayName =
      [metadata.user_name, metadata.full_name, metadata.name, metadata.preferred_username].find(
        (value) => typeof value === "string" && value.trim(),
      )?.trim() || "Member";
    authIdentity.textContent = `Signed in · ${providerNames[provider]} · ${displayName}`;
    senderInput.value = displayName;
    senderInput.readOnly = true;
    senderInput.placeholder = "Verified account name";
    senderLabel.textContent = `Signed-in ${providerNames[provider]} name`;
  }

  setAuthStatus("");
  updateForm();
}

async function initializeAuth() {
  setAuthOptionsEnabled(false);
  setAuthStatus("Checking sign-in options...");

  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) throw new Error(`Auth configuration returned ${response.status}`);
    const config = await response.json();

    if (!config.configured) {
      setAuthStatus("Sign-in setup is not complete yet. Please try again later.", true);
      return;
    }
    if (!window.supabase?.createClient) {
      throw new Error("Supabase client library did not load");
    }

    supabaseClient = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    supabaseClient.auth.onAuthStateChange((_event, session) => applySession(session));
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;

    setAuthOptionsEnabled(true);
    applySession(data.session);
    if (!data.session) setAuthStatus("Choose a sign-in option to continue.");
  } catch (error) {
    console.error("Could not initialize sign-in:", error);
    setAuthStatus("Sign-in is unavailable right now. Please try again later.", true);
  }
}

providerButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    if (!supabaseClient) return;
    const provider = button.dataset.provider;
    setAuthOptionsEnabled(false);
    setAuthStatus(`Opening ${provider} sign-in...`);

    try {
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (error) {
      console.error("OAuth sign-in failed:", error);
      setAuthOptionsEnabled(true);
      setAuthStatus("Could not start sign-in. Please try again.", true);
    }
  });
});

guestSignInButton.addEventListener("click", async () => {
  if (!supabaseClient) return;
  setAuthOptionsEnabled(false);
  setAuthStatus("Starting a guest session...");
  try {
    const { data, error } = await supabaseClient.auth.signInAnonymously();
    if (error) throw error;
    applySession(data.session);
  } catch (error) {
    console.error("Guest sign-in failed:", error);
    setAuthOptionsEnabled(true);
    setAuthStatus("Could not start a guest session. Please try again.", true);
  }
});

signOutButton.addEventListener("click", async () => {
  if (!supabaseClient) return;
  signOutButton.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    applySession(null);
    setAuthStatus("You are signed out.");
  } catch (error) {
    console.error("Sign-out failed:", error);
    setAuthStatus("Could not sign out. Please try again.", true);
  } finally {
    signOutButton.disabled = false;
  }
});

recipientButtons.forEach((button) => {
  button.addEventListener("click", () => selectRecipient(button.dataset.recipient));
});

senderInput.addEventListener("input", () => {
  if (currentSession?.user?.is_anonymous === true) {
    localStorage.setItem("destiny_guest_name", senderInput.value.trim());
  }
  updateForm();
});

messageInput.addEventListener("input", updateForm);

clearMessageButton.addEventListener("click", () => {
  messageInput.value = "";
  updateForm();
  messageInput.focus();
});

document.querySelectorAll(".starter").forEach((button) => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.message;
    updateForm();
    messageInput.focus();
  });
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem("quick_call_theme", nextTheme);
  updateThemeButton();
});

soundToggle.addEventListener("change", () => {
  localStorage.setItem("quick_call_sound", soundToggle.checked ? "on" : "off");
  if (!soundToggle.checked) return;

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    soundToggle.checked = false;
    localStorage.setItem("quick_call_sound", "off");
    setStatus("This browser does not support the success sound", "error");
    return;
  }

  audioContext ??= new AudioContextConstructor();
  audioContext.resume().catch((error) => {
    console.error("Could not enable the success sound:", error);
    soundToggle.checked = false;
    localStorage.setItem("quick_call_sound", "off");
    setStatus("Could not enable the success sound", "error");
  });
});

mascotButton.addEventListener("click", () => {
  mascotNoteIndex = (mascotNoteIndex + 1) % mascotMessages.length;
  mascotNote.textContent = mascotMessages[mascotNoteIndex];
  mascotNote.hidden = false;
  window.clearTimeout(mascotNoteTimer);
  mascotNoteTimer = window.setTimeout(() => {
    mascotNote.hidden = true;
  }, 3500);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (sendButton.disabled) return;

  previewSender.textContent = senderInput.value.trim();
  previewMessage.textContent = messageInput.value.trim();
  setStatus("");
  previewDialog.showModal();
});

editMessageButton.addEventListener("click", () => {
  previewDialog.close();
  messageInput.focus();
});

confirmSendButton.addEventListener("click", () => {
  previewDialog.close();
  void sendMessage();
});

async function sendMessage() {
  if (sendButton.disabled || !currentSession) return;
  sendButton.disabled = true;
  confirmSendButton.disabled = true;
  setStatus("↗ Transmitting...", "sending");

  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error || !data.session) {
      applySession(null);
      setAuthStatus("Your sign-in expired. Please sign in again.", true);
      return;
    }
    currentSession = data.session;

    const response = await fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: currentSession.user.is_anonymous ? senderInput.value.trim() : "",
        message: messageInput.value.trim(),
        recipient: selectedRecipient,
        accessToken: currentSession.access_token,
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401) {
        applySession(null);
        setAuthStatus("Your sign-in expired. Please sign in again.", true);
      }
      throw new Error(result.error || `Delivery endpoint returned ${response.status}`);
    }

    if (result.delivered.length > 0) {
      const deliveredText = result.delivered.join(" + ");
      if (result.failed.length > 0) {
        const failedText = result.failed
          .map(({ channel, reason }) => `${channel} (${reason.replaceAll("_", " ")})`)
          .join(", ");
        setStatus(`⚠ Sent to ${deliveredText}; not sent to ${failedText}`, "error");
      } else {
        setStatus("✓ Transmitted", "success");
        terminal.classList.remove("sent");
        void terminal.offsetWidth;
        terminal.classList.add("sent");
        playSuccessSound();
      }
      messageInput.value = "";
    } else {
      const failedText = result.failed
        .map(({ channel, reason }) => `${channel} (${reason.replaceAll("_", " ")})`)
        .join(", ");
      setStatus(`✕ Not delivered: ${failedText || "delivery service unavailable"}`, "error");
    }
  } catch (error) {
    console.error("Message delivery failed:", error);
    setStatus(`✕ ${error.message || "Message not sent"}`, "error");
  } finally {
    confirmSendButton.disabled = false;
    updateForm();
  }

  statusTimer = window.setTimeout(() => setStatus(""), 5000);
}

restoreState();
