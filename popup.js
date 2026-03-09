const apiKeyInput = document.getElementById("apiKey");
const instructionsInput = document.getElementById("instructions");
const saveBtn = document.getElementById("save");
const statusEl = document.getElementById("status");

// Load saved settings
chrome.storage.sync.get({ apiKey: "", instructions: "" }, (data) => {
  apiKeyInput.value = data.apiKey;
  instructionsInput.value = data.instructions;
});

// Save settings
saveBtn.addEventListener("click", () => {
  chrome.storage.sync.set(
    {
      apiKey: apiKeyInput.value.trim(),
      instructions: instructionsInput.value.trim(),
    },
    () => {
      statusEl.textContent = "Settings saved!";
      setTimeout(() => (statusEl.textContent = ""), 2000);
    }
  );
});
