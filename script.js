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

let selectedRecipient = null;
let statusTimer;
let mascotNoteTimer;
let audioContext;
let mascotNoteIndex = -1;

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
  senderInput.value =
    localStorage.getItem("quick_call_sender") || localStorage.getItem("destiny_sender") || "";
  updateThemeButton();
  selectRecipient("Sammyy (Samar)");
  updateForm();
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
  sendButton.disabled =
    !selectedRecipient ||
    senderInput.value.trim().length === 0 ||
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

recipientButtons.forEach((button) => {
  button.addEventListener("click", () => selectRecipient(button.dataset.recipient));
});

senderInput.addEventListener("input", () => {
  localStorage.setItem("quick_call_sender", senderInput.value.trim());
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
  if (sendButton.disabled) return;
  sendButton.disabled = true;
  confirmSendButton.disabled = true;
  setStatus("↗ Transmitting...", "sending");

  try {
    const response = await fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: senderInput.value.trim(),
        message: messageInput.value.trim(),
        recipient: selectedRecipient,
      }),
    });

    const result = await response.json();
    if (!response.ok) {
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
