const { getSupabaseConfig } = require("../lib/supabase-auth");

module.exports = function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  const config = getSupabaseConfig();
  if (!config) {
    response.status(200).json({ configured: false });
    return;
  }

  response.status(200).json({
    configured: true,
    supabaseUrl: config.url,
    supabaseAnonKey: config.anonKey,
  });
};
