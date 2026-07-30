/*
 * Couche de stockage locale (remplace window.storage de l'environnement Claude.ai).
 * Utilise localStorage avec deux niveaux de sauvegarde de secours pour éviter
 * qu'une écriture corrompue ne fasse perdre les données.
 */
(function () {
  const STORAGE_KEY = 'budgetTempsReel.state.v1';
  const BACKUP_KEY_1 = 'budgetTempsReel.backup.1';
  const BACKUP_KEY_2 = 'budgetTempsReel.backup.2';

  function tryParse(raw) {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function loadState(defaultState) {
    let state = tryParse(localStorage.getItem(STORAGE_KEY));
    if (!state) {
      state = tryParse(localStorage.getItem(BACKUP_KEY_1)) || tryParse(localStorage.getItem(BACKUP_KEY_2));
    }
    if (!state) {
      state = JSON.parse(JSON.stringify(defaultState));
    }
    return state;
  }

  function saveState(state) {
    const raw = JSON.stringify(state);
    try {
      const prevBackup1 = localStorage.getItem(BACKUP_KEY_1);
      if (prevBackup1) localStorage.setItem(BACKUP_KEY_2, prevBackup1);
      const prevMain = localStorage.getItem(STORAGE_KEY);
      if (prevMain) localStorage.setItem(BACKUP_KEY_1, prevMain);
      localStorage.setItem(STORAGE_KEY, raw);
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportStateToFile(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `budget-export-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function importStateFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = tryParse(reader.result);
        if (parsed) resolve(parsed);
        else reject(new Error('Fichier JSON invalide'));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  window.BudgetStorage = { loadState, saveState, exportStateToFile, importStateFromFile };
})();
