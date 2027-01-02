const fs = require("node:fs/promises");
const path = require("node:path");

async function build() {
  const outputDirectory = path.join(__dirname, "dist");
  await fs.mkdir(outputDirectory, { recursive: true });

  for (const file of ["index.html", "styles.css", "script.js"]) {
    await fs.copyFile(path.join(__dirname, file), path.join(outputDirectory, file));
  }

  const supabaseClientPath = path.join(
    __dirname,
    "node_modules/@supabase/supabase-js/dist/umd/supabase.js",
  );
  await fs.copyFile(supabaseClientPath, path.join(outputDirectory, "supabase.js"));
}

build().catch((error) => {
  console.error("Static site build failed:", error);
  process.exitCode = 1;
});
