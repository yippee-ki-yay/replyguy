(() => {
  const BUTTON_ATTR = "data-replyguy";

  // SVG icon: sparkle/magic wand
  const ICON_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
    <path d="M12 2L13.09 8.26L18 6L14.74 10.91L21 12L14.74 13.09L18 18L13.09 15.74L12 22L10.91 15.74L6 18L9.26 13.09L3 12L9.26 10.91L6 6L10.91 8.26L12 2Z"/>
  </svg>`;

  // ── Button injection ─────────────────────────────────────────────

  function injectButtons() {
    const tweets = document.querySelectorAll(
      `article[data-testid="tweet"]:not([${BUTTON_ATTR}])`
    );
    tweets.forEach(addButton);
  }

  function addButton(tweet) {
    tweet.setAttribute(BUTTON_ATTR, "true");

    const actionBar = tweet.querySelector('div[role="group"]');
    if (!actionBar) return;

    const btn = document.createElement("button");
    btn.className = "replyguy-btn";
    btn.title = "ReplyGuy — Generate reply suggestions";
    btn.innerHTML = ICON_SVG;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      const tweetText = getTweetText(tweet);
      const tweetAuthor = getTweetAuthor(tweet);
      showModal(tweetText, tweetAuthor, tweet);
    });

    actionBar.appendChild(btn);
  }

  function getTweetText(tweet) {
    const el = tweet.querySelector('div[data-testid="tweetText"]');
    return el ? el.innerText : "";
  }

  function getTweetAuthor(tweet) {
    // The author handle is in a link like /@username
    const links = tweet.querySelectorAll("a[href*='/']");
    for (const link of links) {
      const match = link.href.match(/(?:twitter\.com|x\.com)\/(@?\w+)$/);
      if (match) return match[1].replace("@", "");
    }
    return "";
  }

  // ── Modal ────────────────────────────────────────────────────────

  let modal = null;
  let lastContext = { tweetText: "", tweetAuthor: "", tweet: null };

  function createModal() {
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "replyguy-modal";
    modal.innerHTML = `
      <div class="replyguy-backdrop"></div>
      <div class="replyguy-card">
        <div class="replyguy-header">
          <span class="replyguy-title">${ICON_SVG} ReplyGuy</span>
          <button class="replyguy-close">&times;</button>
        </div>
        <div class="replyguy-body">
          <div class="replyguy-loading">
            <div class="replyguy-spinner"></div>
            <span>Generating suggestions...</span>
          </div>
          <div class="replyguy-suggestions" style="display:none"></div>
          <div class="replyguy-error" style="display:none"></div>
          <button class="replyguy-retry" style="display:none">Retry</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector(".replyguy-backdrop").addEventListener("click", hideModal);
    modal.querySelector(".replyguy-close").addEventListener("click", hideModal);
    modal.querySelector(".replyguy-retry").addEventListener("click", () => {
      showModal(lastContext.tweetText, lastContext.tweetAuthor, lastContext.tweet);
    });

    return modal;
  }

  function showModal(tweetText, tweetAuthor, tweet) {
    lastContext = { tweetText, tweetAuthor, tweet };

    const m = createModal();
    const loading = m.querySelector(".replyguy-loading");
    const suggestions = m.querySelector(".replyguy-suggestions");
    const errorEl = m.querySelector(".replyguy-error");
    const retryBtn = m.querySelector(".replyguy-retry");

    loading.style.display = "flex";
    suggestions.style.display = "none";
    errorEl.style.display = "none";
    retryBtn.style.display = "none";
    suggestions.innerHTML = "";

    m.classList.add("replyguy-visible");

    chrome.runtime.sendMessage(
      { type: "generateReplies", tweetText, tweetAuthor },
      (response) => {
        loading.style.display = "none";
        retryBtn.style.display = "block";

        if (!response || response.error) {
          errorEl.style.display = "block";
          errorEl.textContent = response?.error || "Something went wrong.";
          return;
        }

        suggestions.style.display = "flex";
        response.replies.forEach((reply) => {
          const card = document.createElement("button");
          card.className = "replyguy-suggestion";
          card.textContent = reply;
          card.addEventListener("click", () => {
            useReply(reply, tweet);
            hideModal();
          });
          suggestions.appendChild(card);
        });
      }
    );
  }

  function hideModal() {
    if (modal) modal.classList.remove("replyguy-visible");
  }

  // ── Insert reply ─────────────────────────────────────────────────

  function useReply(text, tweet) {
    // Try to click the reply button to open the compose box
    const replyBtn = tweet.querySelector('button[data-testid="reply"]');
    if (replyBtn) {
      replyBtn.click();

      // Wait for the compose box to appear, then insert text
      setTimeout(() => {
        const composeBox = document.querySelector(
          'div[data-testid="tweetTextarea_0"]'
        );
        if (composeBox) {
          composeBox.focus();
          // Use execCommand for React-compatible input
          document.execCommand("insertText", false, text);
          return;
        }
        // Fallback: copy to clipboard
        fallbackCopy(text);
      }, 600);
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    navigator.clipboard.writeText(text).then(() => {
      showToast("Reply copied to clipboard!");
    });
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "replyguy-toast";
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("replyguy-toast-visible"));
    setTimeout(() => {
      toast.classList.remove("replyguy-toast-visible");
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  }

  // ── Observer ─────────────────────────────────────────────────────

  const observer = new MutationObserver(() => injectButtons());
  observer.observe(document.body, { childList: true, subtree: true });

  // Initial scan
  injectButtons();

  // ── Tweet scraping for style analysis ────────────────────────

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "scrapeTweets") {
      scrapeTweetsFromProfile(request.handle)
        .then((tweets) => sendResponse({ tweets }))
        .catch((err) => sendResponse({ error: err.message }));
      return true;
    }
  });

  async function scrapeTweetsFromProfile(handle) {
    const currentUrl = window.location.href;
    const profileUrl = `https://x.com/${handle}`;
    const onProfile =
      currentUrl.includes(`x.com/${handle}`) ||
      currentUrl.includes(`twitter.com/${handle}`);

    if (!onProfile) {
      window.location.href = profileUrl;
      await waitForNavigation(handle);
    }

    await waitForTweets();
    const tweets = await collectTweets(20);

    if (!onProfile) {
      window.location.href = currentUrl;
    }

    return tweets;
  }

  function waitForNavigation(handle) {
    return new Promise((resolve, reject) => {
      let checks = 0;
      const interval = setInterval(() => {
        checks++;
        if (checks > 30) {
          clearInterval(interval);
          reject(new Error("Timed out navigating to profile."));
        }
        if (
          window.location.href.includes(`/${handle}`) &&
          document.querySelector('article[data-testid="tweet"]')
        ) {
          clearInterval(interval);
          resolve();
        }
      }, 500);
    });
  }

  function waitForTweets() {
    return new Promise((resolve, reject) => {
      let checks = 0;
      const interval = setInterval(() => {
        checks++;
        if (checks > 20) {
          clearInterval(interval);
          reject(new Error("No tweets found on profile."));
        }
        if (document.querySelector('article[data-testid="tweet"]')) {
          clearInterval(interval);
          resolve();
        }
      }, 500);
    });
  }

  async function collectTweets(targetCount) {
    const seen = new Set();
    const tweets = [];
    let scrollAttempts = 0;

    while (tweets.length < targetCount && scrollAttempts < 10) {
      const articles = document.querySelectorAll('article[data-testid="tweet"]');

      for (const article of articles) {
        if (tweets.length >= targetCount) break;

        const textEl = article.querySelector('div[data-testid="tweetText"]');
        if (!textEl) continue;

        const text = textEl.innerText.trim();
        if (text.length < 10 || seen.has(text)) continue;

        // Skip reposts
        const ctx = article.querySelector('span[data-testid="socialContext"]');
        if (ctx && ctx.textContent.includes("reposted")) continue;

        seen.add(text);
        tweets.push(text);
      }

      if (tweets.length < targetCount) {
        window.scrollBy(0, 1500);
        await new Promise((r) => setTimeout(r, 1200));
        scrollAttempts++;
      }
    }

    return tweets;
  }
})();
