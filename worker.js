// Cloudflare Worker: proxy for the Discord username availability check.
// Browsers cannot call Discord directly (CORS), so this adds the needed headers.

const DISCORD_URL = "https://discord.com/api/v9/unique-username/username-attempt-unauthed";
const USERNAME_PATTERN = /^[a-z0-9_.]{2,32}$/;

export default {
  async fetch(request, env) {
    // Optional: set ALLOWED_ORIGIN in the Worker settings to lock this down,
    // for example https://yourname.github.io
    const allowedOrigin = env.ALLOWED_ORIGIN || "*";
    const requestOrigin = request.headers.get("Origin") || "";

    const cors = {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    const json = (body, status) =>
      new Response(JSON.stringify(body), {
        status: status,
        headers: { ...cors, "Content-Type": "application/json" }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (allowedOrigin !== "*" && requestOrigin !== allowedOrigin) {
      return json({ error: "Origin not allowed" }, 403);
    }

    if (request.method !== "POST") {
      return json({ error: "Use POST" }, 405);
    }

    let username;
    try {
      const body = await request.json();
      username = String(body.username || "").toLowerCase();
    } catch (err) {
      return json({ error: "Invalid JSON" }, 400);
    }

    if (!USERNAME_PATTERN.test(username)) {
      return json({ error: "Invalid username" }, 400);
    }

    let upstream;
    try {
      upstream = await fetch(DISCORD_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username })
      });
    } catch (err) {
      return json({ error: "Could not reach Discord" }, 502);
    }

    const text = await upstream.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      return json({ error: "Unexpected reply from Discord" }, 502);
    }

    // Pass the status through so the app can react to rate limits (429)
    return json(data, upstream.status);
  }
};
