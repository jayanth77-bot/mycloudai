export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GROQ_API_KEY is not set in Vercel Environment Variables." });
    }

    const { messages } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Please send a message." });
    }

    const safeMessages = messages
      .filter(m => m && ["system", "user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-20);

    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: safeMessages,
        temperature: 0.7,
        max_tokens: 1024
      })
    });

    const result = await upstream.json();
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: result?.error?.message || "The AI provider returned an error."
      });
    }

    const reply = result?.choices?.[0]?.message?.content;
    if (!reply) return res.status(502).json({ error: "The AI returned an empty response." });
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(500).json({ error: "Server error. Please try again." });
  }
}
