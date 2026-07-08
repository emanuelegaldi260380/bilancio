/* data.js - Gestione dati, persistenza e funzioni di supporto
   I dati vengono salvati nel localStorage del browser: restano sul tuo computer. */

const DB = (function () {
  const KEY = 'bilancio-familiare-v1';

  const DEFAULT_DATA = {
    accounts: [],
    transactions: [],
  };

  let data = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredCloneSafe(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      return {
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      };
    } catch (e) {
      console.error('Errore nel caricamento dei dati:', e);
      return structuredCloneSafe(DEFAULT_DATA);
    }
  }

  function save() {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  function structuredCloneSafe(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---- ACCOUNTS ---- */
  function getAccounts() { return data.accounts.slice(); }

  function getAccount(id) { return data.accounts.find(a => a.id === id) || null; }

  function addAccount({ name, type, balance }) {
    const acc = {
      id: uid(),
      name: name.trim(),
      type: type || 'conto_corrente',
      openingBalance: round2(Number(balance) || 0),
    };
    data.accounts.push(acc);
    save();
    return acc;
  }

  function updateAccount(id, { name, type, balance }) {
    const acc = getAccount(id);
    if (!acc) return null;
    acc.name = name.trim();
    acc.type = type;
    acc.openingBalance = round2(Number(balance) || 0);
    save();
    return acc;
  }

  function deleteAccount(id) {
    data.accounts = data.accounts.filter(a => a.id !== id);
    data.transactions = data.transactions.filter(t => t.accountId !== id);
    save();
  }

  /* Saldo corrente = saldo iniziale + somma dei movimenti del conto */
  function accountBalance(id) {
    const acc = getAccount(id);
    if (!acc) return 0;
    const sum = data.transactions
      .filter(t => t.accountId === id)
      .reduce((s, t) => s + t.amount, 0);
    return round2(acc.openingBalance + sum);
  }

  function totalBalance() {
    return round2(data.accounts.reduce((s, a) => s + accountBalance(a.id), 0));
  }

  /* ---- TRANSACTIONS ---- */
  function getTransactions() {
    return data.transactions.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }

  function addTransaction({ accountId, date, description, amount, category }) {
    const tx = {
      id: uid(),
      accountId,
      date, // formato YYYY-MM-DD
      description: (description || '').trim(),
      amount: round2(Number(amount) || 0),
      category: category || 'Altro',
      createdAt: Date.now(),
    };
    data.transactions.push(tx);
    save();
    return tx;
  }

  function addTransactionsBulk(list) {
    list.forEach(item => {
      data.transactions.push({
        id: uid(),
        accountId: item.accountId,
        date: item.date,
        description: (item.description || '').trim(),
        amount: round2(Number(item.amount) || 0),
        category: item.category || 'Altro',
        createdAt: Date.now(),
      });
    });
    save();
  }

  function updateTransaction(id, patch) {
    const tx = data.transactions.find(t => t.id === id);
    if (!tx) return null;
    if (patch.accountId !== undefined) tx.accountId = patch.accountId;
    if (patch.date !== undefined) tx.date = patch.date;
    if (patch.description !== undefined) tx.description = patch.description.trim();
    if (patch.amount !== undefined) tx.amount = round2(Number(patch.amount) || 0);
    if (patch.category !== undefined) tx.category = patch.category;
    save();
    return tx;
  }

  function deleteTransaction(id) {
    data.transactions = data.transactions.filter(t => t.id !== id);
    save();
  }

  function getTransaction(id) {
    return data.transactions.find(t => t.id === id) || null;
  }

  /* ---- EXPORT / RESET ---- */
  function exportJSON() { return JSON.stringify(data, null, 2); }

  function importJSON(json) {
    const parsed = JSON.parse(json);
    data = {
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
    save();
  }

  function resetAll() {
    data = structuredCloneSafe(DEFAULT_DATA);
    save();
  }

  return {
    getAccounts, getAccount, addAccount, updateAccount, deleteAccount,
    accountBalance, totalBalance,
    getTransactions, getTransaction, addTransaction, addTransactionsBulk,
    updateTransaction, deleteTransaction,
    exportJSON, importJSON, resetAll,
  };
})();

/* ---- Costanti e helper globali ---- */

const ACCOUNT_TYPES = [
  { value: 'conto_corrente', label: 'Conto corrente', icon: '🏦' },
  { value: 'carta_credito', label: 'Carta di credito', icon: '💳' },
  { value: 'carta_debito', label: 'Carta di debito', icon: '💳' },
  { value: 'contanti', label: 'Contanti', icon: '💶' },
  { value: 'risparmio', label: 'Conto risparmio', icon: '🐷' },
  { value: 'altro', label: 'Altro', icon: '📁' },
];

const CATEGORIES = [
  'Stipendio', 'Entrate varie',
  'Spesa alimentare', 'Casa e affitto', 'Bollette', 'Trasporti',
  'Salute', 'Istruzione', 'Svago e tempo libero', 'Ristoranti',
  'Abbigliamento', 'Assicurazioni', 'Tasse', 'Risparmio e investimenti', 'Altro',
];

function accountTypeInfo(type) {
  return ACCOUNT_TYPES.find(t => t.value === type) || ACCOUNT_TYPES[ACCOUNT_TYPES.length - 1];
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/* Formattazione valuta in stile italiano: € 1.234,56 */
function formatMoney(n) {
  const value = Number(n) || 0;
  return new Intl.NumberFormat('it-IT', {
    style: 'currency', currency: 'EUR',
  }).format(value);
}

function formatDateIT(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function todayISO() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function currentMonthKey() {
  return todayISO().slice(0, 7); // YYYY-MM
}

function monthLabel(monthKey) {
  const months = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
    'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const [y, m] = monthKey.split('-');
  return `${months[Number(m) - 1]} ${y}`;
}
