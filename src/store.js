// The only file that talks to storage. Events are sent to the local server,
// which appends them to log/clicks.jsonl. If the server can't be reached,
// events wait here in memory and are retried until they get through; the
// browser itself keeps nothing.

export function createStore({ endpoint = '/api/log', fetchFn = (...a) => fetch(...a),
                              retryMs = 3000, onStatus = () => {} } = {}) {
  let pending = [];
  let sending = false;
  let retryTimer = null;
  let saving = true;  // false while the server is unreachable

  function setSaving(ok) {
    if (ok !== saving) { saving = ok; }
    onStatus({ saving, pending: pending.length });
  }

  async function flush() {
    if (sending || !pending.length) return;
    sending = true;
    clearTimeout(retryTimer);
    retryTimer = null;
    const batch = pending.slice();
    try {
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
      });
      if (!res.ok) throw new Error('server said ' + res.status);
      pending = pending.slice(batch.length);  // only now are they safe
      sending = false;
      setSaving(true);
      if (pending.length) return flush();
    } catch (err) {
      sending = false;
      setSaving(false);
      retryTimer = setTimeout(flush, retryMs);
    }
  }

  return {
    save(event) {
      pending.push(event);
      onStatus({ saving, pending: pending.length });
      return flush();
    },
    flush,
    // Last-chance send when the page is closing.
    flushOnExit() {
      if (!pending.length || !navigator.sendBeacon) return;
      const sent = navigator.sendBeacon(endpoint, new Blob([JSON.stringify(pending)], { type: 'application/json' }));
      if (sent) pending = [];
    },
    async loadEvents() {
      const res = await fetchFn(endpoint);
      if (!res.ok) throw new Error('could not read the log: ' + res.status);
      return parseLog(await res.text());
    },
    get pending() { return pending.length; },
    get saving() { return saving; },
  };
}

export function parseLog(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* a damaged line is skipped */ }
  }
  return out;
}
