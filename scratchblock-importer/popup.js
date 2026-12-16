const status = document.getElementById("status");
const insertButton = document.getElementById("insert");

insertButton.addEventListener("click", async () => {
  status.textContent = "Connecting to editor…";
  insertButton.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    if (!tab?.id || !tab.url) {
      throw new Error("No active browser tab was found.");
    }

    const isScratch = /^https:\/\/scratch\.mit\.edu\/projects\//.test(tab.url);
    const isTurboWarp = /^https:\/\/([a-z0-9-]+\.)?turbowarp\.org\//.test(tab.url);

    if (!isScratch && !isTurboWarp) {
      throw new Error("Open a Scratch or TurboWarp project editor first.");
    }

    // Inject the content script on demand. This avoids the missing
    // message receiver error when Chrome did not inject it on page load.
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });

    await chrome.scripting.executeScript({\n      target: { tabId: tab.id },\n      world: "MAIN",\n      files: ["page.js"]\n    });\n\n    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "SBI_INSERT",
      code: document.getElementById("code").value
    });

    status.textContent = response?.message || "The editor received the request.";
  } catch (error) {
    status.textContent = "Connection failed: " + error.message;
  } finally {
    insertButton.disabled = false;
  }
});
