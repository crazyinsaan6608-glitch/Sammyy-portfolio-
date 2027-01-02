const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createReceiptId, parseMessageRequest } = require("../lib/message-request");

const validRequest = {
  sender: "  Sam  ",
  message: "  Hello  ",
  recipient: "Sammyy (Samar)",
  reason: "call-back",
  callTime: "evening",
  timeZone: "Asia/Kolkata",
  urgent: true,
};

test("normalizes a valid message request and its time zone", () => {
  assert.deepEqual(parseMessageRequest(validRequest), {
    sender: "Sam",
    message: "Hello",
    reason: "Call me back",
    callTime: "Evening",
    timeZone: new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata" })
      .resolvedOptions().timeZone,
    urgent: true,
  });
});

test("rejects unrecognized metadata and invalid time zones", () => {
  for (const changes of [
    { reason: "mention-everyone" },
    { callTime: "midnight" },
    { timeZone: "not/a-time-zone" },
    { urgent: "true" },
  ]) {
    assert.equal(parseMessageRequest({ ...validRequest, ...changes }), null);
  }
});

test("creates a compact receipt reference", () => {
  assert.match(createReceiptId(), /^QC-[A-F0-9]{12}$/);
});
