const apiKeyInput = document.getElementById("apiKey");
const instructionsInput = document.getElementById("instructions");
const handleInput = document.getElementById("handle");
const saveBtn = document.getElementById("save");
const scanBtn = document.getElementById("scanBtn");
const statusEl = document.getElementById("status");
const scanStatusEl = document.getElementById("scanStatus");

// Load saved settings
chrome.storage.sync.get({ apiKey: "", instructions: "", handle: "" }, (data) => {
  apiKeyInput.value = data.apiKey;
  instructionsInput.value = data.instructions;
  handleInput.value = data.handle;
});

// Show existing tweet count
chrome.storage.local.get({ styleTweets: [] }, (data) => {
  if (data.styleTweets.length > 0) {
    scanStatusEl.textContent = `${data.styleTweets.length} tweets saved for style matching.`;
    scanStatusEl.className = "scan-status scan-success";
  }
});

// Save settings
saveBtn.addEventListener("click", () => {
  chrome.storage.sync.set(
    {
      apiKey: apiKeyInput.value.trim(),
      instructions: instructionsInput.value.trim(),
      handle: handleInput.value.trim().replace(/^@/, ""),
    },
    () => {
      statusEl.textContent = "Settings saved!";
      setTimeout(() => (statusEl.textContent = ""), 2000);
    }
  );
});

// Scan tweets
scanBtn.addEventListener("click", async () => {
  const handle = handleInput.value.trim().replace(/^@/, "");
  if (!handle) {
    scanStatusEl.textContent = "Enter your handle first.";
    scanStatusEl.className = "scan-status scan-error";
    return;
  }

  scanBtn.disabled = true;
  scanStatusEl.textContent = "Scanning...";
  scanStatusEl.className = "scan-status";

  try {
    const response = await chrome.runtime.sendMessage({
      type: "scanTweets",
      handle,
    });

    if (response.error) {
      scanStatusEl.textContent = response.error;
      scanStatusEl.className = "scan-status scan-error";
    } else {
      scanStatusEl.textContent = `Done! ${response.count} tweets saved for style matching.`;
      scanStatusEl.className = "scan-status scan-success";
      chrome.storage.sync.set({ handle });
    }
  } catch (err) {
    scanStatusEl.textContent = `Error: ${err.message}`;
    scanStatusEl.className = "scan-status scan-error";
  } finally {
    scanBtn.disabled = false;
  }
});
