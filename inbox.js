/*
 * Boîte de réception : récupère les dépenses déposées à distance et les ajoute à l'app.
 * Le jeton a sa propre clé localStorage : il ne part ni dans l'export JSON ni avec un import.
 */
(function () {
  const INBOX_URL = 'https://budget-inbox.sofianeboualegue.workers.dev';
  const TOKEN_KEY = 'budgetTempsReel.inboxToken';
  let running = false;

  // POST uniquement : le service worker répond aux GET depuis son cache.
  async function call(path, body, token) {
    const res = await fetch(INBOX_URL + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw Object.assign(new Error('inbox'), { status: res.status });
    return res.json();
  }

  function merge(state, entries) {
    let added = 0;
    entries.forEach((e) => {
      if (state.transactions.some((t) => t.id === e.id)) return;
      const [y, m, d] = e.date.split('-').map(Number);
      state.transactions.push({
        id: e.id,
        type: 'expense',
        amount: e.amount,
        category: e.category,
        note: e.note,
        enteredBy: state.settings.household[0],
        date: new Date(y, m - 1, d, 12).toISOString(),
        necessity: 'besoin'
      });
      added++;
    });
    return added;
  }

  const isPaired = () => !!localStorage.getItem(TOKEN_KEY);

  async function pair(code) {
    const { token } = await call('/pair', { code });
    localStorage.setItem(TOKEN_KEY, token);
  }

  // `apply` ajoute les écritures et renvoie true seulement si elles sont enregistrées sur l'appareil.
  async function sync(apply) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token || running) return;
    running = true;
    try {
      const { entries } = await call('/pull', {}, token);
      if (entries.length && apply(entries)) await call('/ack', { ids: entries.map((e) => e.id) }, token);
    } catch (e) {
      if (e.status === 401 && localStorage.getItem(TOKEN_KEY) === token) localStorage.removeItem(TOKEN_KEY);
    } finally {
      running = false;
    }
  }

  window.BudgetInbox = { merge, isPaired, pair, sync };
})();
