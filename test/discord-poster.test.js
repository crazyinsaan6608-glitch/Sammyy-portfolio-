const assert = require("node:assert/strict");
const { test } = require("node:test");
const sharp = require("sharp");
const { createMessagePoster, wrapText } = require("../lib/discord-poster");

test("renders a shareable PNG poster with all message details", async () => {
  const poster = await createMessagePoster(
    "Unverified · Alex",
    "<hello> & welcome\nPlease call me back.",
    {
      reason: "Call me back",
      callTime: "Evening",
      timeZone: "Asia/Kolkata",
      urgent: true,
      receipt: "QC-123456ABCDEF",
    },
  );
  const metadata = await sharp(poster).metadata();

  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 1200);
  assert.equal(metadata.height, 675);
  assert.equal(metadata.width / metadata.height, 16 / 9);
  assert.deepEqual([...poster.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test("keeps the poster 16:9 for the longest accepted message", async () => {
  const poster = await createMessagePoster("A".repeat(60), "Call me. ".repeat(55), {
    reason: "Call me back",
    callTime: "Evening",
    timeZone: "Asia/Kolkata",
    urgent: false,
    receipt: "QC-123456ABCDEF",
  });
  const metadata = await sharp(poster).metadata();

  assert.equal(metadata.width, 1200);
  assert.equal(metadata.height, 675);
});

test("renders a fixed-size poster for Devanagari messages", async () => {
  const poster = await createMessagePoster(
    "Unverified · Rahul",
    "भाई मुझे शाम को कॉल कर लेना, बहुत जरूरी बात करनी है।",
    {
      reason: "Call me back",
      callTime: "Evening",
      timeZone: "Asia/Kolkata",
      urgent: false,
      receipt: "QC-123456ABCDEF",
    },
  );
  const metadata = await sharp(poster).metadata();

  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 1200);
  assert.equal(metadata.height, 675);
});

test("wraps long words without losing message characters", () => {
  const text = `${"x".repeat(90)} final`;
  const lines = wrapText(text, 40);
  assert.equal(lines.join("").replaceAll(" ", ""), text.replaceAll(" ", ""));
  assert.ok(lines.every((line) => Array.from(line).length <= 40));
});
