const source = document.getElementById('source');
const insert = document.getElementById('insert');
const clear = document.getElementById('clear');
const status = document.getElementById('status');

function setStatus(message, kind = '') {
  status.textContent = message;
  status.className = kind;
}

insert.addEventListener('click', async () => {
  const code = source.value.trim();
  if (!code) return setStatus('Paste some Scratchblocks code first.', 'error');
  insert.disabled = true;
  setStatus('Sending code to the open editor…');
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (!tab || !tab.id) throw new Error('No active browser tab.');
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: 'SBI_INSERT',
      code
    });
    if (!response || !response.ok) throw new Error(response?.error || 'The editor did not respond.');
    const skipped = response.skipped?.length
      ? ' Unsupported lines: ' + response.skipped.join(' | ')
      : '';
    setStatus('Inserted ' + response.count + ' block(s).' + skipped, response.skipped?.length ? '' : 'ok');
  } catch (error) {
    setStatus(error.message || String(error), 'error');
  } finally {
    insert.disabled = false;
  }
});

clear.addEventListener('click', () => {
  source.value = '';
  setStatus('Editor cleared.');
});