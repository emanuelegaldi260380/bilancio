/* app.js - Logica dell'interfaccia: navigazione, rendering e gestione eventi */

(function () {
  'use strict';

  /* ---------- Navigazione tra le schede ---------- */
  const tabs = document.querySelectorAll('.tab');
  const views = document.querySelectorAll('.view');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const view = tab.dataset.view;
      tabs.forEach(t => t.classList.toggle('active', t === tab));
      views.forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
      renderAll();
    });
  });

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  /* ---------- Modale ---------- */
  const overlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalForm = document.getElementById('modal-form');

  function openModal(title, bodyHTML, onSubmit) {
    modalTitle.textContent = title;
    modalForm.innerHTML = bodyHTML;
    overlay.classList.remove('hidden');
    modalForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(modalForm);
      const values = Object.fromEntries(fd.entries());
      if (onSubmit(values) !== false) closeModal();
    };
    const firstInput = modalForm.querySelector('input, select');
    if (firstInput) firstInput.focus();
  }

  function closeModal() {
    overlay.classList.add('hidden');
    modalForm.innerHTML = '';
    modalForm.onsubmit = null;
  }

  document.getElementById('modal-close').addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  /* ---------- Helper HTML ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function accountOptions(selectedId) {
    return DB.getAccounts().map(a =>
      `<option value="${a.id}" ${a.id === selectedId ? 'selected' : ''}>${esc(a.name)}</option>`
    ).join('');
  }

  function categoryOptions(selected) {
    return CATEGORIES.map(c =>
      `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`
    ).join('');
  }

  function accountTypeOptions(selected) {
    return ACCOUNT_TYPES.map(t =>
      `<option value="${t.value}" ${t.value === selected ? 'selected' : ''}>${t.icon} ${t.label}</option>`
    ).join('');
  }

  /* ================= ACCOUNTS ================= */

  function accountModal(existing) {
    const isEdit = !!existing;
    const html = `
      <label>Nome del conto
        <input type="text" name="name" required placeholder="Es. Conto Intesa, Carta Visa..."
          value="${isEdit ? esc(existing.name) : ''}">
      </label>
      <label>Tipo
        <select name="type">${accountTypeOptions(isEdit ? existing.type : 'conto_corrente')}</select>
      </label>
      <label>${isEdit ? 'Saldo iniziale' : 'Saldo attuale'} (€)
        <input type="number" name="balance" step="0.01" placeholder="0,00"
          value="${isEdit ? existing.openingBalance : ''}">
      </label>
      <p class="empty" style="margin:0">Il saldo iniziale è il punto di partenza. Ogni movimento che aggiungi lo aggiorna automaticamente.</p>
      <div class="modal-actions">
        <button type="button" class="btn" id="cancel-btn">Annulla</button>
        <button type="submit" class="btn primary">${isEdit ? 'Salva' : 'Aggiungi'}</button>
      </div>`;
    openModal(isEdit ? 'Modifica conto' : 'Nuovo conto', html, (v) => {
      if (!v.name.trim()) { toast('Inserisci un nome'); return false; }
      if (isEdit) { DB.updateAccount(existing.id, v); toast('Conto aggiornato'); }
      else { DB.addAccount(v); toast('Conto aggiunto'); }
      renderAll();
    });
    document.getElementById('cancel-btn').onclick = closeModal;
  }

  function renderAccounts() {
    const list = document.getElementById('accounts-list');
    const accounts = DB.getAccounts();
    if (!accounts.length) {
      list.innerHTML = '<p class="empty">Nessun conto aggiunto. Aggiungi il tuo primo conto corrente, carta o portafoglio contanti.</p>';
      return;
    }
    list.innerHTML = accounts.map(a => {
      const info = accountTypeInfo(a.type);
      const bal = DB.accountBalance(a.id);
      return `
        <div class="account-card">
          <div class="acc-top">
            <span class="account-icon">${info.icon}</span>
          </div>
          <div class="account-type">${esc(info.label)}</div>
          <div class="account-name">${esc(a.name)}</div>
          <div class="account-balance ${bal < 0 ? 'negative' : ''}">${formatMoney(bal)}</div>
          <div class="account-actions">
            <button class="btn small" data-edit-account="${a.id}">Modifica</button>
            <button class="btn small danger" data-del-account="${a.id}">Elimina</button>
          </div>
        </div>`;
    }).join('');

    list.querySelectorAll('[data-edit-account]').forEach(btn => {
      btn.onclick = () => accountModal(DB.getAccount(btn.dataset.editAccount));
    });
    list.querySelectorAll('[data-del-account]').forEach(btn => {
      btn.onclick = () => {
        const acc = DB.getAccount(btn.dataset.delAccount);
        if (confirm(`Eliminare "${acc.name}" e tutti i suoi movimenti?`)) {
          DB.deleteAccount(acc.id);
          toast('Conto eliminato');
          renderAll();
        }
      };
    });
  }

  document.getElementById('btn-add-account').onclick = () => accountModal(null);

  /* ================= TRANSACTIONS ================= */

  function transactionModal(existing) {
    const isEdit = !!existing;
    if (!DB.getAccounts().length) { toast('Aggiungi prima un conto'); return; }
    const amountAbs = isEdit ? Math.abs(existing.amount) : '';
    const isIncome = isEdit ? existing.amount >= 0 : false;
    const html = `
      <div class="segmented" id="tx-type">
        <button type="button" data-type="expense" class="${isIncome ? '' : 'active'}">Uscita</button>
        <button type="button" data-type="income" class="${isIncome ? 'active' : ''}">Entrata</button>
      </div>
      <input type="hidden" name="txtype" value="${isIncome ? 'income' : 'expense'}">
      <div class="row">
        <label>Importo (€)
          <input type="number" name="amount" step="0.01" min="0" required placeholder="0,00" value="${amountAbs}">
        </label>
        <label>Data
          <input type="date" name="date" required value="${isEdit ? existing.date : todayISO()}">
        </label>
      </div>
      <label>Conto
        <select name="accountId">${accountOptions(isEdit ? existing.accountId : DB.getAccounts()[0].id)}</select>
      </label>
      <label>Categoria
        <select name="category">${categoryOptions(isEdit ? existing.category : 'Spesa alimentare')}</select>
      </label>
      <label>Descrizione
        <input type="text" name="description" placeholder="Es. Supermercato, Stipendio..." value="${isEdit ? esc(existing.description) : ''}">
      </label>
      <div class="modal-actions">
        <button type="button" class="btn" id="cancel-btn">Annulla</button>
        <button type="submit" class="btn primary">${isEdit ? 'Salva' : 'Aggiungi'}</button>
      </div>`;
    openModal(isEdit ? 'Modifica movimento' : 'Nuovo movimento', html, (v) => {
      const abs = Math.abs(Number(v.amount) || 0);
      if (!abs) { toast('Inserisci un importo'); return false; }
      const signed = v.txtype === 'income' ? abs : -abs;
      const payload = {
        accountId: v.accountId, date: v.date,
        description: v.description, amount: signed, category: v.category,
      };
      if (isEdit) { DB.updateTransaction(existing.id, payload); toast('Movimento aggiornato'); }
      else { DB.addTransaction(payload); toast('Movimento aggiunto'); }
      renderAll();
    });
    document.getElementById('cancel-btn').onclick = closeModal;

    // Toggle entrata/uscita
    const seg = document.getElementById('tx-type');
    const hidden = modalForm.querySelector('input[name="txtype"]');
    seg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        seg.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
        hidden.value = b.dataset.type;
      };
    });
  }

  document.getElementById('btn-add-transaction').onclick = () => transactionModal(null);

  // Filtri
  const fAccount = document.getElementById('filter-account');
  const fCategory = document.getElementById('filter-category');
  const fType = document.getElementById('filter-type');
  const fSearch = document.getElementById('filter-search');
  [fAccount, fCategory, fType].forEach(el => el.addEventListener('change', renderTransactions));
  fSearch.addEventListener('input', renderTransactions);

  function refreshFilterOptions() {
    const accVal = fAccount.value;
    fAccount.innerHTML = '<option value="">Tutti i conti</option>' + accountOptions(null);
    fAccount.value = accVal;
    const catVal = fCategory.value;
    fCategory.innerHTML = '<option value="">Tutte le categorie</option>' + categoryOptions(null);
    fCategory.value = catVal;
  }

  function renderTransactions() {
    const container = document.getElementById('transactions-list');
    let txs = DB.getTransactions();

    if (fAccount.value) txs = txs.filter(t => t.accountId === fAccount.value);
    if (fCategory.value) txs = txs.filter(t => t.category === fCategory.value);
    if (fType.value === 'income') txs = txs.filter(t => t.amount >= 0);
    if (fType.value === 'expense') txs = txs.filter(t => t.amount < 0);
    const q = fSearch.value.trim().toLowerCase();
    if (q) txs = txs.filter(t => t.description.toLowerCase().includes(q));

    if (!txs.length) {
      container.innerHTML = '<p class="empty">Nessun movimento trovato.</p>';
      return;
    }

    const rows = txs.map(t => {
      const acc = DB.getAccount(t.accountId);
      return `
        <tr>
          <td class="tx-date">${formatDateIT(t.date)}</td>
          <td>${esc(t.description) || '<span class="empty">—</span>'}</td>
          <td><span class="tag">${esc(t.category)}</span></td>
          <td>${acc ? esc(acc.name) : '<span class="empty">conto eliminato</span>'}</td>
          <td class="tx-amount ${t.amount < 0 ? 'negative' : 'positive'}">${formatMoney(t.amount)}</td>
          <td style="text-align:right; white-space:nowrap">
            <button class="icon-btn" title="Modifica" data-edit-tx="${t.id}" style="color:var(--primary)">✎</button>
            <button class="icon-btn" title="Elimina" data-del-tx="${t.id}">🗑</button>
          </td>
        </tr>`;
    }).join('');

    container.innerHTML = `
      <table class="tx-table">
        <thead>
          <tr><th>Data</th><th>Descrizione</th><th>Categoria</th><th>Conto</th><th style="text-align:right">Importo</th><th></th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;

    container.querySelectorAll('[data-edit-tx]').forEach(btn => {
      btn.onclick = () => transactionModal(DB.getTransaction(btn.dataset.editTx));
    });
    container.querySelectorAll('[data-del-tx]').forEach(btn => {
      btn.onclick = () => {
        if (confirm('Eliminare questo movimento?')) {
          DB.deleteTransaction(btn.dataset.delTx);
          toast('Movimento eliminato');
          renderAll();
        }
      };
    });
  }

  /* ================= DASHBOARD ================= */

  function renderDashboard() {
    const monthKey = currentMonthKey();
    document.getElementById('stat-total').textContent = formatMoney(DB.totalBalance());
    document.getElementById('stat-month-label').textContent = 'Nel mese di ' + monthLabel(monthKey);
    document.getElementById('cat-month').textContent = '· ' + monthLabel(monthKey);

    const monthTxs = DB.getTransactions().filter(t => t.date.startsWith(monthKey));
    const income = monthTxs.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const expense = monthTxs.filter(t => t.amount < 0).reduce((s, t) => s + t.amount, 0);
    const net = income + expense;

    document.getElementById('stat-income').textContent = formatMoney(income);
    document.getElementById('stat-expense').textContent = formatMoney(expense);
    const netEl = document.getElementById('stat-net');
    netEl.textContent = formatMoney(net);
    netEl.className = 'card-value ' + (net < 0 ? 'negative' : 'positive');

    const accCount = DB.getAccounts().length;
    document.getElementById('stat-total-hint').textContent =
      accCount ? `${accCount} ${accCount === 1 ? 'conto' : 'conti'} monitorati` : 'Nessun conto ancora';

    renderCategoryChart(monthTxs);
    renderAccountsSummary();
    renderRecent();
  }

  function renderCategoryChart(monthTxs) {
    const chart = document.getElementById('category-chart');
    const byCat = {};
    monthTxs.filter(t => t.amount < 0).forEach(t => {
      byCat[t.category] = (byCat[t.category] || 0) + Math.abs(t.amount);
    });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    if (!entries.length) {
      chart.innerHTML = '<p class="empty">Nessuna spesa registrata questo mese.</p>';
      return;
    }
    const max = entries[0][1];
    chart.innerHTML = entries.map(([cat, amt]) => `
      <div class="cat-row">
        <div class="cat-head"><span>${esc(cat)}</span><strong>${formatMoney(amt)}</strong></div>
        <div class="cat-bar"><div style="width:${Math.max(4, (amt / max) * 100)}%"></div></div>
      </div>`).join('');
  }

  function renderAccountsSummary() {
    const box = document.getElementById('accounts-summary');
    const accounts = DB.getAccounts();
    if (!accounts.length) {
      box.innerHTML = '<p class="empty">Nessun conto aggiunto. Vai su "Conti e carte".</p>';
      return;
    }
    box.innerHTML = accounts.map(a => {
      const info = accountTypeInfo(a.type);
      const bal = DB.accountBalance(a.id);
      return `<div class="acc-row">
        <span class="name">${info.icon} ${esc(a.name)}</span>
        <strong class="${bal < 0 ? 'negative' : ''}">${formatMoney(bal)}</strong>
      </div>`;
    }).join('');
  }

  function renderRecent() {
    const box = document.getElementById('recent-transactions');
    const txs = DB.getTransactions().slice(0, 8);
    if (!txs.length) {
      box.innerHTML = '<p class="empty">Nessun movimento registrato.</p>';
      return;
    }
    box.innerHTML = `<table class="tx-table"><tbody>` + txs.map(t => {
      const acc = DB.getAccount(t.accountId);
      return `<tr>
        <td class="tx-date">${formatDateIT(t.date)}</td>
        <td>${esc(t.description) || '<span class="empty">—</span>'}</td>
        <td><span class="tag">${esc(t.category)}</span></td>
        <td>${acc ? esc(acc.name) : ''}</td>
        <td class="tx-amount ${t.amount < 0 ? 'negative' : 'positive'}">${formatMoney(t.amount)}</td>
      </tr>`;
    }).join('') + `</tbody></table>`;
  }

  /* ================= IMPORT CSV ================= */

  let importData = null; // { headers, rows }

  const importAccountSel = document.getElementById('import-account');
  const importFile = document.getElementById('import-file');
  const mappingBox = document.getElementById('import-mapping');
  const mapDate = document.getElementById('map-date');
  const mapDesc = document.getElementById('map-desc');
  const mapAmount = document.getElementById('map-amount');
  const mapSign = document.getElementById('map-sign');

  function refreshImportAccounts() {
    importAccountSel.innerHTML = DB.getAccounts().length
      ? accountOptions(null)
      : '<option value="">Aggiungi prima un conto</option>';
  }

  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!DB.getAccounts().length) { toast('Aggiungi prima un conto'); importFile.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      importData = CSVUtil.parse(reader.result);
      if (!importData.headers.length) { toast('File CSV vuoto o non valido'); return; }
      setupMapping();
    };
    reader.readAsText(file, 'utf-8');
  });

  function setupMapping() {
    const opts = importData.headers.map(h => `<option value="${esc(h)}">${esc(h)}</option>`).join('');
    mapDate.innerHTML = opts;
    mapDesc.innerHTML = opts;
    mapAmount.innerHTML = opts;
    const guess = CSVUtil.guessMapping(importData.headers);
    mapDate.value = guess.date;
    mapDesc.value = guess.desc;
    mapAmount.value = guess.amount;
    mappingBox.classList.remove('hidden');
    renderImportPreview();
  }

  [mapDate, mapDesc, mapAmount, mapSign].forEach(el => el.addEventListener('change', renderImportPreview));

  function buildImportRows() {
    const sign = mapSign.value;
    return importData.rows.map(r => {
      const date = CSVUtil.parseDate(r[mapDate.value]);
      let amount = CSVUtil.parseAmount(r[mapAmount.value]);
      if (isNaN(amount)) amount = 0;
      if (sign === 'expense') amount = -Math.abs(amount);
      else if (sign === 'income') amount = Math.abs(amount);
      return {
        date,
        description: r[mapDesc.value] || '',
        amount,
        valid: !!date && amount !== 0,
      };
    });
  }

  function renderImportPreview() {
    const rows = buildImportRows();
    const valid = rows.filter(r => r.valid);
    const preview = rows.slice(0, 6);
    document.getElementById('import-preview').innerHTML = `
      <p><strong>${valid.length}</strong> movimenti pronti su ${rows.length} righe.
      ${rows.length - valid.length ? `<span class="empty">(${rows.length - valid.length} righe saltate: data o importo mancante)</span>` : ''}</p>
      <table>
        <thead><tr><th>Data</th><th>Descrizione</th><th>Importo</th></tr></thead>
        <tbody>${preview.map(r => `
          <tr>
            <td>${r.date ? formatDateIT(r.date) : '<span class="empty">?</span>'}</td>
            <td>${esc(r.description)}</td>
            <td class="${r.amount < 0 ? 'negative' : 'positive'}">${formatMoney(r.amount)}</td>
          </tr>`).join('')}</tbody>
      </table>
      ${rows.length > 6 ? `<p class="empty">…e altre ${rows.length - 6} righe</p>` : ''}`;
  }

  document.getElementById('btn-confirm-import').addEventListener('click', () => {
    const accountId = importAccountSel.value;
    if (!accountId) { toast('Seleziona un conto'); return; }
    const rows = buildImportRows().filter(r => r.valid);
    if (!rows.length) { toast('Nessun movimento valido da importare'); return; }
    DB.addTransactionsBulk(rows.map(r => ({
      accountId, date: r.date, description: r.description,
      amount: r.amount, category: r.amount >= 0 ? 'Entrate varie' : 'Altro',
    })));
    toast(`${rows.length} movimenti importati`);
    importData = null;
    importFile.value = '';
    mappingBox.classList.add('hidden');
    document.querySelector('.tab[data-view="transactions"]').click();
  });

  /* ================= RENDER GLOBALE ================= */

  function renderAll() {
    refreshFilterOptions();
    refreshImportAccounts();
    renderDashboard();
    renderAccounts();
    renderTransactions();
  }

  // Avvio
  document.getElementById('stat-total-hint').textContent = '';
  renderAll();
})();
