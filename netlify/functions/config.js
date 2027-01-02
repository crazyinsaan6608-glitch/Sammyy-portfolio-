const { getSupabaseConfig } = require("../../lib/supabase-auth");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    const configResponse = {
      statusCode: 405,
      headers: {
        Allow: "GET",
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({ error: "Method not allowed" }),
    };
    return configResponse;
  }

  const config = getSupabaseConfig();
  return {
    statusCode: 200,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
    body: JSON.stringify(
      config
        ? { configured: true, supabaseUrl: config.url, supabaseAnonKey: config.anonKey }
        : { configured: false },
    ),
  };
};
