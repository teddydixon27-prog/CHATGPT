(() => {
  if (window.__scratchBlockImporterInstalled) return;
  window.__scratchBlockImporterInstalled = true;

  const pending = new Map();

  window.addEventListener("message", event => {
    if (event.source !== window || event.data?.source !== "SBI_PAGE" || event.data?.type !== "RESULT") return;
    const resolve = pending.get(event.data.requestId);
    if (!resolve) return;
    pending.delete(event.data.requestId);
    resolve({message: event.data.message});
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type !== "SBI_INSERT") return;

    const requestId = "sbi-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    const timeout = setTimeout(() => {
      if (!pending.has(requestId)) return;
      pending.delete(requestId);
      sendResponse({message:"The page adapter did not respond. Make sure the Scratch/TurboWarp Code tab is open, then try again."});
    }, 5000);

    pending.set(requestId, result => {
      clearTimeout(timeout);
      sendResponse(result);
    });

    window.postMessage({source:"SBI_EXTENSION", type:"INSERT", requestId, code:msg.code || ""}, "*");
    return true;
  });
})();