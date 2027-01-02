const recipientButtons = [...document.querySelectorAll(".recipient")];
const senderInput = document.querySelector("#sender");
const messageInput = document.querySelector("#message");
const sendButton = document.querySelector("#send");
const form = document.querySelector("#message-form");
const status = document.querySelector("#status");
const terminal = document.querySelector(".terminal");
const charCount = document.querySelector("#char-count");
const senderCount = document.querySelector("#sender-count");
const clearMessageButton = document.querySelector("#clear-message");
const previewDialog = document.querySelector("#preview-dialog");
const previewSender = document.querySelector("#preview-sender");
const previewMessage = document.querySelector("#preview-message");
const editMessageButton = document.querySelector("#edit-message");
const confirmSendButton = document.querySelector("#confirm-send");
const themeToggle = document.querySelector("#theme-toggle");
const themeLabel = document.querySelector("#theme-label");
const languageToggle = document.querySelector("#language-toggle");
const shareButton = document.querySelector("#share-link");
const clearSavedDataButton = document.querySelector("#clear-saved-data");
const installButton = document.querySelector("#install-app");
const shareDialog = document.querySelector("#share-dialog");
const shareUrlInput = document.querySelector("#share-url");
const shareQrImage = document.querySelector("#share-qr");
const shareStatus = document.querySelector("#share-status");
const copyShareButton = document.querySelector("#copy-share");
const closeShareButton = document.querySelector("#close-share");
const connectionStatus = document.querySelector("#connection-status");
const soundToggle = document.querySelector("#sound-toggle");
const mascotButton = document.querySelector("#mascot-button");
const mascotNote = document.querySelector("#mascot-note");
const draftSaveState = document.querySelector("#draft-save-state");
const reasonInput = document.querySelector("#reason");
const callTimeInput = document.querySelector("#call-time");
const urgentInput = document.querySelector("#urgent");
const timeZoneNote = document.querySelector("#time-zone-note");
const receipt = document.querySelector("#receipt");
const receiptText = document.querySelector("#receipt-text");
const copyReceiptButton = document.querySelector("#copy-receipt");
const previewReason = document.querySelector("#preview-reason");
const previewTime = document.querySelector("#preview-time");
const previewUrgent = document.querySelector("#preview-urgent");

let selectedRecipient = null;
let statusTimer;
let mascotNoteTimer;
let audioContext;
let mascotNoteIndex = -1;
let deferredInstallPrompt = null;
let isSending = false;
const initialLanguage = new URLSearchParams(window.location.search).get("lang");
let language =
  initialLanguage === "hi" || initialLanguage === "en"
    ? initialLanguage
    : localStorage.getItem("quick_call_language") === "hi"
      ? "hi"
      : "en";
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const dailyAccents = ["gold", "rose", "sage", "ocean", "violet"];
const messages = {
  en: {
    lightMode: "Light mode",
    darkMode: "Dark mode",
    switchThemeLight: "Switch to light theme",
    switchThemeDark: "Switch to dark theme",
    switchHindi: "Switch to Hindi",
    switchEnglish: "Switch to English",
    shareSetup: "Share this setup",
    clearSavedData: "Clear saved details",
    installApp: "Install Quick Call",
    shareStep: "SHARE A SETUP",
    shareTitle: "Share a prefilled link",
    sharePrivacy: "This link includes reason, call time, urgency, and language—not your name or message.",
    shareQrAlt: "QR code for the prefilled link",
    shareUrlLabel: "Share link",
    close: "Close",
    copyLink: "Copy link",
    copyReceipt: "Copy receipt",
    receiptCopied: "Receipt copied",
    receiptCopyFailed: "Could not copy the receipt. Select its code to copy it.",
    copied: "Link copied",
    copyFailed: "Could not copy. Select and copy the link above.",
    qrFailed: "Could not create the QR code. Try copying the link instead.",
    savedDataCleared: "Saved details cleared from this browser.",
    installFailed: "Could not start installation. Use your browser menu to install.",
    installManual: "Use your browser menu and choose “Install” or “Add to Home Screen”.",
    keyboardHint: "Tip: press Ctrl/⌘ + Enter to review your message.",
    offline: "You’re offline. Drafts are saved here; sending needs internet.",
    mascotAria: "Say hello to your cosmic buddy",
    messageForm: "Message transmission form",
    spotifyTitle: "Spotify player: The Child In Us",
    eyebrow: "Transmission System",
    tagline: "// direct line — no noise",
    chooseRecipient: "01 — Choose Recipient",
    recipient: "Recipient",
    nameAndMessage: "02 — Your Name & Message",
    senderLabel: "Your name (unverified)",
    senderPlaceholder: "Your name (unverified)...",
    identityNote: "No sign-in needed. Names are unverified.",
    messageLabel: "Your message",
    messagePlaceholder: "Transmit your message...",
    draftNote: "Your draft is saved only in this browser.",
    draftSaved: "Draft saved on this device.",
    draftSaveFailed: "Could not save this draft on this device.",
    messageRetentionNote: "If delivered and analytics is configured, your unverified name, message, reason, call time, time zone, urgency, and receipt are stored in the private owner dashboard for 30 days.",
    analyticsSaveFailed: "Message delivered, but private history could not be saved.",
    reasonLabel: "Message reason",
    reasonCallBack: "Call me back",
    reasonCheckingIn: "Just checking in",
    reasonCatchUp: "Want to catch up",
    reasonOther: "Something else",
    callTimeLabel: "Preferred call time",
    timeZoneNote: "Times use your local time: {zone}",
    timeAnytime: "Anytime",
    timeMorning: "Morning",
    timeAfternoon: "Afternoon",
    timeEvening: "Evening",
    urgentLabel: "Mark as urgent (highlight only; no extra ping)",
    clearMessage: "Clear message",
    quickStarts: "Quick message starters",
    quickStart: "QUICK START",
    starterCallBack: "Call me when free",
    starterCheckingIn: "Just checking in",
    starterMissYou: "Miss you",
    starterUrgent: "Urgent call",
    transmit: "Transmit",
    successSound: "Play a tiny sound on success",
    finalCheck: "FINAL CHECK",
    reviewTransmission: "Review transmission",
    from: "FROM",
    to: "TO",
    reason: "REASON",
    preferredTime: "CALL TIME",
    priority: "PRIORITY",
    message: "MESSAGE",
    backToEdit: "Back to edit",
    confirmTransmit: "Confirm & transmit",
    musicPlayer: "Music player",
    soundtrack: "SOUNDTRACK // THE CHILD IN US",
    footer: "Quick Call · Secure Channel · Always On",
    urgent: "URGENT",
    normal: "Normal",
    transmitting: "↗ Transmitting...",
    transmitted: "✓ Transmitted",
    sentPartial: "⚠ Sent to {delivered}; not sent to {failed}",
    notDelivered: "✕ Not delivered: {reason}",
    sendFailed: "✕ Message not sent: {reason}",
    receipt: "Receipt: {id}",
    soundUnsupported: "This browser does not support the success sound",
    soundEnableFailed: "Could not enable the success sound",
    mascotUrgent: "Buddy is highlighting this as urgent 🚨",
    mascotCallBack: "Buddy says: hope you get to talk soon ☎️",
    mascotCheckingIn: "Buddy sends a little hello your way ✨",
    mascotCatchUp: "Buddy is ready for a good catch-up 🌟",
    mascotOther: "Buddy is here to pass your message along 💫",
    mascotMessages: [
      "You’ve got this! Sending a cosmic high-five ✨",
      "Tiny buddy says: go make someone’s day 🌟",
      "A little hello from the stars ☄️",
      "You’re doing great. Keep shining 💫",
    ],
  },
  hi: {
    lightMode: "Light mode",
    darkMode: "Dark mode",
    switchThemeLight: "Light theme par switch karein",
    switchThemeDark: "Dark theme par switch karein",
    switchHindi: "Hindi par switch karein",
    switchEnglish: "English par switch karein",
    shareSetup: "Ye setup share karein",
    clearSavedData: "Saved details saaf karein",
    installApp: "Quick Call install karein",
    shareStep: "SETUP SHARE KAREIN",
    shareTitle: "Pehle se bhara link share karein",
    sharePrivacy: "Link mein wajah, call time, urgency aur language hai—naam ya message nahi.",
    shareQrAlt: "Prefilled link ka QR code",
    shareUrlLabel: "Share link",
    close: "Band karein",
    copyLink: "Link copy karein",
    copyReceipt: "Receipt copy karein",
    receiptCopied: "Receipt copy ho gayi",
    receiptCopyFailed: "Receipt copy nahi hui. Code select karke copy karein.",
    copied: "Link copy ho gaya",
    copyFailed: "Copy nahi hua. Upar wale link ko select karke copy karein.",
    qrFailed: "QR code nahi bana. Link copy karke try karein.",
    savedDataCleared: "Saved details is browser se saaf ho gayi.",
    installFailed: "Install shuru nahi hua. Browser menu se install karein.",
    installManual: "Browser menu kholkar “Install” ya “Add to Home Screen” chunein.",
    keyboardHint: "Tip: message review karne ke liye Ctrl/⌘ + Enter dabayein.",
    offline: "Internet nahi hai. Draft save rahega; bhejne ke liye internet chahiye.",
    mascotAria: "Apne cosmic buddy ko hello bolein",
    messageForm: "Message bhejne ka form",
    spotifyTitle: "Spotify player: The Child In Us",
    eyebrow: "Message bhejne ka system",
    tagline: "// seedhi baat — bina shor",
    chooseRecipient: "01 — Kise bhejna hai",
    recipient: "Receiver",
    nameAndMessage: "02 — Aapka naam aur message",
    senderLabel: "Aapka naam (verify nahi hai)",
    senderPlaceholder: "Apna naam likhein (unverified)...",
    identityNote: "Login ki zaroorat nahi. Naam verify nahi hote.",
    messageLabel: "Aapka message",
    messagePlaceholder: "Apna message likhein...",
    draftNote: "Draft sirf isi browser mein save hota hai.",
    draftSaved: "Draft is device par save ho gaya.",
    draftSaveFailed: "Draft is device par save nahi ho saka.",
    messageRetentionNote: "Analytics configured hone par deliver kiya hua unverified naam, message, wajah, call time, time zone, urgency aur receipt private owner dashboard mein 30 din tak save rahega.",
    analyticsSaveFailed: "Message bhej diya, par private history save nahi hui.",
    reasonLabel: "Message kyun bhej rahe hain?",
    reasonCallBack: "Mujhe wapas call karein",
    reasonCheckingIn: "Bas haal-chaal poochna hai",
    reasonCatchUp: "Baat karni hai",
    reasonOther: "Kuch aur",
    callTimeLabel: "Call karne ka pasandeeda time",
    timeZoneNote: "Time aapke local time ke hisaab se: {zone}",
    timeAnytime: "Kabhi bhi",
    timeMorning: "Subah",
    timeAfternoon: "Dopahar",
    timeEvening: "Shaam",
    urgentLabel: "Zaroori mark karein (sirf highlight, extra ping nahi)",
    clearMessage: "Message saaf karein",
    quickStarts: "Jaldi message likhne ke options",
    quickStart: "JALDI SHURU",
    starterCallBack: "Free ho toh call karna",
    starterCheckingIn: "Bas haal pooch raha hoon",
    starterMissYou: "Yaad aa rahi hai",
    starterUrgent: "Zaroori call",
    transmit: "Bhej do",
    successSound: "Bhejne par chhoti si sound",
    finalCheck: "Aakhri baar check karein",
    reviewTransmission: "Message review karein",
    from: "BHEJNE WALA",
    to: "KISKO",
    reason: "WAJAH",
    preferredTime: "CALL TIME",
    priority: "PRIORITY",
    message: "MESSAGE",
    backToEdit: "Wapas edit karein",
    confirmTransmit: "Confirm karke bhejein",
    musicPlayer: "Music player",
    soundtrack: "MUSIC // THE CHILD IN US",
    footer: "Quick Call · Secure Channel · Hamesha online",
    urgent: "ZAROORI",
    normal: "Normal",
    transmitting: "↗ Bhej rahe hain...",
    transmitted: "✓ Message bhej diya",
    sentPartial: "⚠ {delivered} par bheja; {failed} par nahi bhej paaye",
    notDelivered: "✕ Message nahi bheja gaya: {reason}",
    sendFailed: "✕ Message nahi bheja gaya: {reason}",
    receipt: "Receipt: {id}",
    soundUnsupported: "Is browser mein success sound support nahi hoti",
    soundEnableFailed: "Success sound chalu nahi ho saki",
    mascotUrgent: "Buddy ne ise zaroori mark kiya hai 🚨",
    mascotCallBack: "Buddy kehta hai: jaldi baat ho ☎️",
    mascotCheckingIn: "Buddy ki taraf se ek chhota hello ✨",
    mascotCatchUp: "Buddy baat-cheet ke liye ready hai 🌟",
    mascotOther: "Buddy tumhara message aage bhej raha hai 💫",
    mascotMessages: [
      "Tum kar loge! Cosmic high-five ✨",
      "Chhota buddy kehta hai: kisi ka din bana do 🌟",
      "Taaron ki taraf se ek chhota hello ☄️",
      "Tum bahut achha kar rahe ho 💫",
    ],
  },
};

function t(key, values = {}) {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    messages[language][key],
  );
}

function updateDraftSaveState(state) {
  draftSaveState.dataset.state = state;
  draftSaveState.textContent = t(state === "failed" ? "draftSaveFailed" : "draftSaved");
  draftSaveState.hidden = false;
}

function restoreState() {
  const now = new Date();
  const localDay = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
  );
  const searchParams = new URLSearchParams(window.location.search);
  document.documentElement.dataset.accent = dailyAccents[localDay % dailyAccents.length];
  if (localStorage.getItem("quick_call_theme") === "light") {
    document.documentElement.dataset.theme = "light";
  }
  soundToggle.checked = localStorage.getItem("quick_call_sound") === "on";
  senderInput.value = (
    localStorage.getItem("quick_call_sender") || localStorage.getItem("destiny_sender") || ""
  ).slice(0, senderInput.maxLength);
  messageInput.value = (localStorage.getItem("quick_call_draft") || "").slice(
    0,
    messageInput.maxLength,
  );
  draftSaveState.hidden = !messageInput.value;
  if (messageInput.value) updateDraftSaveState("saved");
  const savedReason = searchParams.get("reason") || localStorage.getItem("quick_call_reason");
  reasonInput.value = ["call-back", "checking-in", "catch-up", "other"].includes(savedReason)
    ? savedReason
    : "call-back";
  const savedCallTime = searchParams.get("callTime") || localStorage.getItem("quick_call_time");
  callTimeInput.value = ["anytime", "morning", "afternoon", "evening"].includes(savedCallTime)
    ? savedCallTime
    : "anytime";
  const savedUrgent = searchParams.get("urgent") || localStorage.getItem("quick_call_urgent");
  urgentInput.checked = savedUrgent === "true";
  applyLanguage();
  updateThemeButton();
  updateTimeZoneNote();
  if (!draftSaveState.hidden) {
    draftSaveState.textContent = t(
      draftSaveState.dataset.state === "failed" ? "draftSaveFailed" : "draftSaved",
    );
  }
  selectRecipient("Sammyy (Samar)");
  updateForm();
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.i18nAria));
  });
  document.querySelectorAll("[data-i18n-title]").forEach((element) => {
    element.title = t(element.dataset.i18nTitle);
  });
  document.querySelectorAll("[data-i18n-alt]").forEach((element) => {
    element.alt = t(element.dataset.i18nAlt);
  });
  document.querySelectorAll(".starter").forEach((button) => {
    button.dataset.messageEn ||= button.dataset.message;
    button.dataset.message = language === "hi" ? button.dataset.messageHi : button.dataset.messageEn;
  });
  languageToggle.textContent = language === "hi" ? "English" : "हिंदी";
  languageToggle.setAttribute("aria-label", t(language === "hi" ? "switchEnglish" : "switchHindi"));
  updateThemeButton();
  updateTimeZoneNote();
  if (!receipt.hidden && receipt.dataset.reference) {
    receiptText.textContent = t("receipt", { id: receipt.dataset.reference });
  }
}

function updateTimeZoneNote() {
  timeZoneNote.textContent = t("timeZoneNote", { zone: timeZone });
}

function showMascotReaction() {
  const reactionKey = urgentInput.checked
    ? "mascotUrgent"
    : {
        "call-back": "mascotCallBack",
        "checking-in": "mascotCheckingIn",
        "catch-up": "mascotCatchUp",
        other: "mascotOther",
      }[reasonInput.value];

  mascotButton.dataset.reaction = urgentInput.checked ? "urgent" : reasonInput.value;
  mascotButton.classList.remove("reacting");
  void mascotButton.offsetWidth;
  mascotButton.classList.add("reacting");
  mascotNote.textContent = t(reactionKey || "mascotOther");
  mascotNote.hidden = false;
  window.clearTimeout(mascotNoteTimer);
  mascotNoteTimer = window.setTimeout(() => {
    mascotNote.hidden = true;
    mascotButton.classList.remove("reacting");
  }, 2800);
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
  senderCount.textContent = `${senderInput.value.length} / ${senderInput.maxLength}`;
  charCount.classList.toggle(
    "near-limit",
    messageInput.value.length >= messageInput.maxLength - 50,
  );
  sendButton.disabled =
    !selectedRecipient ||
    senderInput.value.trim().length === 0 ||
    messageInput.value.trim().length === 0 ||
    !navigator.onLine ||
    isSending;
  confirmSendButton.disabled = !navigator.onLine || isSending;
}

function updateConnectionStatus() {
  const offline = !navigator.onLine;
  connectionStatus.hidden = !offline;
  connectionStatus.textContent = offline ? t("offline") : "";
  updateForm();
}

function updateThemeButton() {
  const isLight = document.documentElement.dataset.theme === "light";
  themeLabel.textContent = t(isLight ? "darkMode" : "lightMode");
  themeToggle.setAttribute("aria-label", t(isLight ? "switchThemeDark" : "switchThemeLight"));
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

languageToggle.addEventListener("click", () => {
  language = language === "en" ? "hi" : "en";
  localStorage.setItem("quick_call_language", language);
  applyLanguage();
});

shareButton.addEventListener("click", async () => {
  const shareUrl = new URL("/", window.location.origin);
  shareUrl.searchParams.set("reason", reasonInput.value);
  shareUrl.searchParams.set("callTime", callTimeInput.value);
  shareUrl.searchParams.set("urgent", String(urgentInput.checked));
  shareUrl.searchParams.set("lang", language);

  shareUrlInput.value = shareUrl.toString();
  shareStatus.textContent = "";
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "Quick Call",
        text: t("sharePrivacy"),
        url: shareUrl.toString(),
      });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
      console.error("Native sharing failed; showing QR and copy options:", error);
    }
  }
  shareQrImage.src = `/api/qr?data=${encodeURIComponent(shareUrl.toString())}`;
  shareDialog.showModal();
});

shareQrImage.addEventListener("error", () => {
  shareStatus.textContent = t("qrFailed");
});

copyShareButton.addEventListener("click", async () => {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable");
    await navigator.clipboard.writeText(shareUrlInput.value);
    shareStatus.textContent = t("copied");
  } catch (error) {
    console.error("Could not copy the share link:", error);
    shareUrlInput.focus();
    shareUrlInput.select();
    shareStatus.textContent = t("copyFailed");
  }
});

closeShareButton.addEventListener("click", () => shareDialog.close());

copyReceiptButton.addEventListener("click", async () => {
  const reference = receipt.dataset.reference;
  if (!reference) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable");
    await navigator.clipboard.writeText(reference);
    setStatus(t("receiptCopied"), "success");
  } catch (error) {
    console.error("Could not copy the delivery receipt:", error);
    setStatus(t("receiptCopyFailed"), "error");
  }
});

clearSavedDataButton.addEventListener("click", () => {
  [
    "quick_call_sender",
    "destiny_sender",
    "quick_call_draft",
    "quick_call_reason",
    "quick_call_time",
    "quick_call_urgent",
  ].forEach((key) => localStorage.removeItem(key));
  const currentUrl = new URL(window.location.href);
  ["reason", "callTime", "urgent"].forEach((parameter) =>
    currentUrl.searchParams.delete(parameter),
  );
  window.history.replaceState(window.history.state, "", currentUrl);
  senderInput.value = "";
  messageInput.value = "";
  draftSaveState.hidden = true;
  delete draftSaveState.dataset.state;
  reasonInput.value = "call-back";
  callTimeInput.value = "anytime";
  urgentInput.checked = false;
  receipt.hidden = true;
  receiptText.textContent = "";
  delete receipt.dataset.reference;
  setStatus(t("savedDataCleared"), "success");
  updateForm();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    setStatus(t("installManual"));
    return;
  }
  try {
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === "accepted") installButton.hidden = true;
  } catch (error) {
    console.error("Could not prompt to install Quick Call:", error);
    setStatus(t("installFailed"), "error");
  } finally {
    deferredInstallPrompt = null;
  }
});

window.addEventListener("appinstalled", () => {
  installButton.hidden = true;
  deferredInstallPrompt = null;
});

if (window.matchMedia("(display-mode: standalone)").matches) {
  installButton.hidden = true;
}

senderInput.addEventListener("input", () => {
  localStorage.setItem("quick_call_sender", senderInput.value.trim());
  updateForm();
});

messageInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    if (!sendButton.disabled) form.requestSubmit();
  }
});

messageInput.addEventListener("input", () => {
  try {
    localStorage.setItem("quick_call_draft", messageInput.value);
    if (messageInput.value) updateDraftSaveState("saved");
    else draftSaveState.hidden = true;
  } catch (error) {
    console.error("Could not save the local draft:", error);
    updateDraftSaveState("failed");
  }
  updateForm();
});

reasonInput.addEventListener("change", () => {
  localStorage.setItem("quick_call_reason", reasonInput.value);
  showMascotReaction();
});

callTimeInput.addEventListener("change", () => {
  localStorage.setItem("quick_call_time", callTimeInput.value);
});

urgentInput.addEventListener("change", () => {
  localStorage.setItem("quick_call_urgent", String(urgentInput.checked));
  showMascotReaction();
});

clearMessageButton.addEventListener("click", () => {
  messageInput.value = "";
  localStorage.removeItem("quick_call_draft");
  draftSaveState.hidden = true;
  delete draftSaveState.dataset.state;
  updateForm();
  messageInput.focus();
});

document.querySelectorAll(".starter").forEach((button) => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.message;
    localStorage.setItem("quick_call_draft", messageInput.value);
    updateDraftSaveState("saved");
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
    setStatus(t("soundUnsupported"), "error");
    return;
  }

  audioContext ??= new AudioContextConstructor();
  audioContext.resume().catch((error) => {
    console.error("Could not enable the success sound:", error);
    soundToggle.checked = false;
    localStorage.setItem("quick_call_sound", "off");
    setStatus(t("soundEnableFailed"), "error");
  });
});

mascotButton.addEventListener("click", () => {
  const mascotMessages = messages[language].mascotMessages;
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
  previewReason.textContent = reasonInput.selectedOptions[0].textContent;
  previewTime.textContent = `${callTimeInput.selectedOptions[0].textContent} (${timeZone})`;
  previewUrgent.textContent = urgentInput.checked ? t("urgent") : t("normal");
  previewMessage.textContent = messageInput.value.trim();
  setStatus("");
  confirmSendButton.disabled = !navigator.onLine || isSending;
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
  if (isSending) return;
  if (!navigator.onLine) {
    setStatus(t("offline"), "error");
    updateConnectionStatus();
    return;
  }
  if (!senderInput.value.trim() || !messageInput.value.trim()) return;
  isSending = true;
  form.setAttribute("aria-busy", "true");
  updateForm();
  receipt.hidden = true;
  delete receipt.dataset.reference;
  setStatus(t("transmitting"), "sending");

  try {
    const response = await fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: senderInput.value.trim(),
        message: messageInput.value.trim(),
        recipient: selectedRecipient,
        reason: reasonInput.value,
        callTime: callTimeInput.value,
        timeZone,
        urgent: urgentInput.checked,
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
        setStatus(t("sentPartial", { delivered: deliveredText, failed: failedText }), "error");
      } else {
        setStatus(
          result.analyticsSaved ? t("transmitted") : `${t("transmitted")} · ${t("analyticsSaveFailed")}`,
          result.analyticsSaved ? "success" : "error",
        );
        if (result.receipt) {
          receipt.dataset.reference = result.receipt;
          receiptText.textContent = t("receipt", { id: result.receipt });
          receipt.hidden = false;
        }
        terminal.classList.remove("sent");
        void terminal.offsetWidth;
        terminal.classList.add("sent");
        playSuccessSound();
      }
      messageInput.value = "";
      localStorage.removeItem("quick_call_draft");
      draftSaveState.hidden = true;
      delete draftSaveState.dataset.state;
    } else {
      const failedText = result.failed
        .map(({ channel, reason }) => `${channel} (${reason.replaceAll("_", " ")})`)
        .join(", ");
      setStatus(t("notDelivered", { reason: failedText || "delivery service unavailable" }), "error");
    }
  } catch (error) {
    console.error("Message delivery failed:", error);
    setStatus(t("sendFailed", { reason: error.message || "unknown error" }), "error");
  } finally {
    isSending = false;
    form.removeAttribute("aria-busy");
    updateForm();
  }

  statusTimer = window.setTimeout(() => setStatus(""), 5000);
}

restoreState();
updateConnectionStatus();
window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);

if (window.location.pathname === "/") {
  fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventType: "page_view" }),
    keepalive: true,
  })
    .then((response) => {
      if (!response.ok) throw new Error(`Analytics endpoint returned ${response.status}`);
    })
    .catch((error) => {
      console.error("Could not record this anonymous page view:", error);
    });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.error("Could not register the offline app shell:", error);
    });
  });
}
