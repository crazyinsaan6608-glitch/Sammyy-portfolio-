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
  assert.ok(metadata.height > 600);
  assert.deepEqual([...poster.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test("wraps long words without losing message characters", () => {
  const text = `${"x".repeat(90)} final`;
  const lines = wrapText(text, 40);
  assert.equal(lines.join("").replaceAll(" ", ""), text.replaceAll(" ", ""));
  assert.ok(lines.every((line) => Array.from(line).length <= 40));
});
