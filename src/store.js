// The only file that talks to storage. Events are sent to the local server,
// which appends them to log/clicks.jsonl. If the server can't be reached,
// events wait here in memory and are retried until they get through; the
// browser itself keeps nothing.
//
// Delivery is at least once: an event whose POST arrived but whose reply was
// lost is sent again, and the page-close beacon may repeat a batch already in
// flight. Readers drop repeats by session + seq (history.js), so that's safe;
// losing an event is not.

export const STORE_SETTINGS = {
  batchSize: 200,         // events per POST (the server takes up to 1 MB)
  beaconBytes: 60000,     // per page-close beacon (browsers allow about 64 KB)
};

export function createStore({ endpoint = '/api/log', fetchFn = (...a) => fetch(...a),
                              retryMs = 3000, onStatus = () => {},
                              sendBeacon = (url, data) => navigator.sendBeacon?.(url, data) ?? false,
                              settings = STORE_SETTINGS } = {}) {
  let pending = [];
  let sending = false;
  let retryTimer = null;
  let saving = true;  // false while the server is unreachable

  const report = () => onStatus({ saving, pending: pending.length });
  // Sent events leave the queue by identity, not by count, so events added
  // or sent by a beacon meanwhile are never dropped by mistake.
  const drop = (sent) => { const s = new Set(sent); pending = pending.filter((e) => !s.has(e)); };

  async function flush() {
    if (sending || !pending.length) return;
    sending = true;
    clearTimeout(retryTimer);
    retryTimer = null;
    const batch = pending.slice(0, settings.batchSize);
    try {
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
      });
      if (!res.ok) throw new Error('server said ' + res.status);
      drop(batch);  // only now are they safe
      sending = false;
      saving = true;
      report();
      if (pending.length) return flush();
    } catch (err) {
      sending = false;
      saving = false;
      report();
      retryTimer = setTimeout(flush, retryMs);
    }
  }

  return {
    save(event) {
      pending.push(event);
      report();
      return flush();
    },
    flush,
    // Last-chance send when the page is closing: as many beacons as it
    // takes, each under the browser's size limit. A beacon the browser
    // refuses leaves its events (and the rest) in the queue.
    flushOnExit() {
      let i = 0;
      while (i < pending.length) {
        let j = i + 1;
        let size = JSON.stringify([pending[i]]).length;
        while (j < pending.length && size + JSON.stringify(pending[j]).length + 1 <= settings.beaconBytes) {
          size += JSON.stringify(pending[j]).length + 1;
          j += 1;
        }
        const chunk = pending.slice(i, j);
        if (!sendBeacon(endpoint, new Blob([JSON.stringify(chunk)], { type: 'application/json' }))) break;
        i = j;
      }
      drop(pending.slice(0, i));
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
