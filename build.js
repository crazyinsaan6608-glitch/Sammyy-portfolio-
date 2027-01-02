const fs = require("node:fs/promises");
const path = require("node:path");

async function build() {
  const outputDirectory = path.join(__dirname, "dist");
  await fs.mkdir(outputDirectory, { recursive: true });

  for (const file of [
    "index.html",
    "styles.css",
    "script.js",
    "app.webmanifest",
    "quick-call-icon.svg",
    "service-worker.js",
    "status.html",
    "status.js",
    "status.css",
  ]) {
    await fs.copyFile(path.join(__dirname, file), path.join(outputDirectory, file));
  }
  await fs.rm(path.join(outputDirectory, "supabase.js"), { force: true });
}

build().catch((error) => {
  console.error("Static site build failed:", error);
  process.exitCode = 1;
});
