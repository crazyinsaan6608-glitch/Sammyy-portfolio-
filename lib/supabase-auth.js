function getSupabaseConfig() {
  const configuredUrl = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  if (!configuredUrl || !anonKey) return null;

  try {
    const url = new URL(configuredUrl);
    const isLocal = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
      return null;
    }
    return { url: url.origin, anonKey };
  } catch {
    return null;
  }
}

async function authenticateSender(accessToken, guestName) {
  const config = getSupabaseConfig();
  if (!config) {
    return { error: "Authentication is not configured yet.", status: 503 };
  }
  if (typeof accessToken !== "string" || accessToken.length < 20 || accessToken.length > 4096) {
    return { error: "Sign in before sending a message.", status: 401 };
  }

  let response;
  try {
    response = await fetch(`${config.url}/auth/v1/user`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    console.error("Supabase authentication request failed");
    return { error: "Could not verify your sign-in. Please try again.", status: 503 };
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      return { error: "Your sign-in expired. Please sign in again.", status: 401 };
    }
    console.error("Supabase authentication service returned:", response.status);
    return { error: "Could not verify your sign-in. Please try again.", status: 503 };
  }

  let user;
  try {
    user = await response.json();
  } catch {
    return { error: "Could not verify your sign-in. Please try again.", status: 503 };
  }

  if (!user || typeof user.id !== "string") {
    return { error: "Could not verify your sign-in. Please sign in again.", status: 401 };
  }

  if (user.is_anonymous === true) {
    const name = typeof guestName === "string" ? guestName.trim() : "";
    if (name.length < 1 || name.length > 60) {
      return { error: "Enter a guest name (up to 60 characters).", status: 400 };
    }
    return {
      sender: `Guest (unverified) · ${name} · ${user.id.slice(0, 8)}`,
      userId: user.id,
    };
  }

  const provider = user.app_metadata?.provider;
  const providerNames = {
    google: "Google",
    github: "GitHub",
    discord: "Discord",
  };
  if (!Object.hasOwn(providerNames, provider)) {
    return {
      error: "Use Google, GitHub, Discord, or continue as guest.",
      status: 403,
    };
  }

  const metadata = user.user_metadata || {};
  const displayName =
    [metadata.user_name, metadata.full_name, metadata.name, metadata.preferred_username].find(
      (value) => typeof value === "string" && value.trim(),
    )?.trim() || "Member";

  return {
    sender: `${providerNames[provider]} · ${displayName} · ${user.id.slice(0, 8)}`,
    userId: user.id,
  };
}

module.exports = { authenticateSender, getSupabaseConfig };
