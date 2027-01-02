const { randomUUID } = require("node:crypto");

const reasons = {
  "call-back": "Call me back",
  "checking-in": "Just checking in",
  "catch-up": "Want to catch up",
  other: "Something else",
};

const callTimes = {
  anytime: "Anytime",
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
};

function parseMessageRequest(data) {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    data.recipient !== "Sammyy (Samar)"
  ) {
    return null;
  }

  const sender = typeof data.sender === "string" ? data.sender.trim() : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  const timeZone = typeof data.timeZone === "string" ? data.timeZone.trim() : "";

  if (
    sender.length < 1 ||
    sender.length > 60 ||
    message.length < 1 ||
    message.length > 500 ||
    !Object.hasOwn(reasons, data.reason) ||
    !Object.hasOwn(callTimes, data.callTime) ||
    typeof data.urgent !== "boolean" ||
    timeZone.length < 1 ||
    timeZone.length > 64
  ) {
    return null;
  }

  let validTimeZone;
  try {
    validTimeZone = new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone;
  } catch {
    return null;
  }

  return {
    sender,
    message,
    reason: reasons[data.reason],
    callTime: callTimes[data.callTime],
    timeZone: validTimeZone,
    urgent: data.urgent,
  };
}

function createReceiptId() {
  return `QC-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
}

module.exports = { createReceiptId, parseMessageRequest };
