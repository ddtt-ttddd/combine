// Cloudflare Worker：讓 GitHub Pages 上的格格呼叫 Claude API（選用）
// 1. Cloudflare 後台 → Workers → 建立 Worker，貼上這段程式
// 2. Settings → Variables：新增 Secret「ANTHROPIC_API_KEY」（你的 API 金鑰）
//    以及一般變數「ALLOW_ORIGIN」＝你的網站網址，例如 https://你的帳號.github.io
// 3. 把 Worker 網址填進 config.js 的 AI_ENDPOINT

export default {
  async fetch(req, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOW_ORIGIN || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

    let body;
    try { body = await req.json(); } catch { return new Response("Bad JSON", { status: 400, headers: cors }); }
    const messages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
    if (!messages.length) return new Response("No messages", { status: 400, headers: cors });

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: body.json ? 1200 : 500,
        messages: messages.map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 20000) })),
      }),
    });
    if (!r.ok) return new Response(JSON.stringify({ error: r.status }), { status: r.status === 429 ? 429 : 502, headers: { ...cors, "content-type": "application/json" } });
    const data = await r.json();
    const text = (data.content || []).map(c => c.text || "").join("");
    return new Response(JSON.stringify({ text }), { headers: { ...cors, "content-type": "application/json" } });
  },
};
