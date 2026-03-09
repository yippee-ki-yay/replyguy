chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "generateReplies") {
    generateReplies(request.tweetText, request.tweetAuthor)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: err.message }));
    return true; // keep channel open for async response
  }
});

async function generateReplies(tweetText, tweetAuthor) {
  const settings = await chrome.storage.sync.get({
    apiKey: "",
    instructions: "",
  });

  if (!settings.apiKey) {
    return {
      error:
        "No API key configured. Click the ReplyGuy extension icon to add your Anthropic API key.",
    };
  }

  const systemPrompt = `You are ReplyGuy, an assistant that generates short, engaging reply suggestions for X/Twitter posts. Generate exactly 3 reply suggestions.

Rules:
- Each reply must be under 280 characters
- Vary the tone: one witty/clever, one thoughtful/insightful, one friendly/supportive
- Sound natural and human, not like a bot
- Match the language of the original post
- Do not use hashtags unless they're clearly relevant
${settings.instructions ? `\nUser's custom instructions:\n${settings.instructions}` : ""}

Respond ONLY with a JSON array of 3 strings. No other text. Example:
["reply one", "reply two", "reply three"]`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": settings.apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 512,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: `Post by @${tweetAuthor || "unknown"}:\n"${tweetText}"`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const text = data.content[0].text.trim();

  try {
    const replies = JSON.parse(text);
    if (Array.isArray(replies) && replies.length > 0) {
      return { replies };
    }
    throw new Error("Unexpected format");
  } catch {
    // Fallback: try to extract JSON array from the response
    const match = text.match(/\[[\s\S]*\]/);
    if (match) {
      return { replies: JSON.parse(match[0]) };
    }
    return { error: "Failed to parse reply suggestions." };
  }
}
