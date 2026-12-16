(() => {
  if (window.__scratchBlockImporterContent) return;
  window.__scratchBlockImporterContent = true;

  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('bridge.js');
  script.onload = () => script.remove();
  (document.head || document.documentElement).appendChild(script);

  const pending = new Map();
  let nextId = 1;

  window.addEventListener('message', event => {
    if (event.source !== window || !event.data || event.data.source !== 'SBI_PAGE') return;
    const item = pending.get(event.data.requestId);
    if (!item) return;
    pending.delete(event.data.requestId);
    item(event.data.result);
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type !== 'SBI_INSERT') return;
    const requestId = String(nextId++);
    const timeout = setTimeout(() => {
      pending.delete(requestId);
      sendResponse({ok:false, error:'Could not connect to the Scratch/TurboWarp editor. Reload the editor tab and try again.'});
    }, 8000);

    pending.set(requestId, result => {
      clearTimeout(timeout);
      sendResponse(result || {ok:false, error:'The editor returned no result.'});
    });

    window.postMessage({
      source: 'SBI_EXTENSION',
      requestId,
      code: message.code
    }, '*');
    return true;
  });
})();