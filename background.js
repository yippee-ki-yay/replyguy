chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "generateReplies") {
    generateReplies(request.tweetText, request.tweetAuthor)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: err.message }));
    return true;
  }

  if (request.type === "scanTweets") {
    scanTweets(request.handle)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: err.message }));
    return true;
  }
});

async function scanTweets(handle) {
  const tabs = await chrome.tabs.query({
    url: ["https://x.com/*", "https://twitter.com/*"],
  });

  if (tabs.length === 0) {
    return { error: "Open x.com in a tab first, then try again." };
  }

  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      tabs[0].id,
      { type: "scrapeTweets", handle },
      (response) => {
        if (chrome.runtime.lastError) {
          resolve({
            error: "Could not reach x.com tab. Refresh x.com and try again.",
          });
          return;
        }
        if (response.error) {
          resolve(response);
        } else {
          chrome.storage.local.set({ styleTweets: response.tweets }, () => {
            resolve({ count: response.tweets.length });
          });
        }
      }
    );
  });
}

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

  // Load style tweets
  const local = await chrome.storage.local.get({ styleTweets: [] });
  const styleTweets = local.styleTweets;

  let styleBlock = "";
  if (styleTweets.length > 0) {
    const examples = styleTweets
      .slice(0, 20)
      .map((t, i) => `${i + 1}. "${t}"`)
      .join("\n");
    styleBlock = `\n\nWriting style reference — the user's own tweets. Match this voice, vocabulary, sentence structure, punctuation habits, and level of formality:\n${examples}\n`;
  }

  const systemPrompt = `You are ReplyGuy, an assistant that generates short, engaging reply suggestions for X/Twitter posts. Generate exactly 3 reply suggestions.

Rules:
- Each reply must be under 280 characters
- Vary the tone: one witty/clever, one thoughtful/insightful, one friendly/supportive
- Sound natural and human, not like a bot
- Match the language of the original post
- Do not use hashtags unless they're clearly relevant
${styleBlock}${settings.instructions ? `\nUser's custom instructions:\n${settings.instructions}` : ""}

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
    const match = text.match(/\[[\s\S]*\]/);
    if (match) {
      return { replies: JSON.parse(match[0]) };
    }
    return { error: "Failed to parse reply suggestions." };
  }
}
