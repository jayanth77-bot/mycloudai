export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GROQ_API_KEY is missing from Vercel Environment Variables."
      });
    }

    const { messages } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Please send a message."
      });
    }

    const safeMessages = messages
      .filter(
        (m) =>
          m &&
          ["system", "user", "assistant"].includes(m.role) &&
          typeof m.content === "string"
      )
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 12000)
      }));

    const upstream = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          reasoning_effort: "high",
          max_completion_tokens: 4096,
          messages: safeMessages,
          tools: [
            { type: "browser_search" },
            { type: "code_interpreter" }
          ]
        })
      }
    );

    const result = await upstream.json();

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error:
          result?.error?.message ||
          "Groq could not complete the request. Please try again later."
      });
    }

    const reply = result?.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return res.status(502).json({
        error: "The AI returned no text. Please try a simpler question."
      });
    }

    return res.status(200).json({ reply });

  } catch {
    return res.status(500).json({
      error: "A server error occurred. Please try again."
    });
  }
}
