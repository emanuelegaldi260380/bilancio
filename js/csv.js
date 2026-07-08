/* csv.js - Lettura e interpretazione dei file CSV esportati da banche/carte */

const CSVUtil = (function () {

  /* Parser CSV robusto: gestisce virgolette, separatori , o ; e newline nei campi */
  function parse(text) {
    // Rileva il separatore piu' probabile guardando la prima riga
    const firstLine = text.split(/\r?\n/).find(l => l.trim().length) || '';
    const delimiter = countChar(firstLine, ';') > countChar(firstLine, ',') ? ';' : ',';

    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') { field += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { field += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === delimiter) { row.push(field); field = ''; }
        else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
        else if (ch === '\r') { /* ignora */ }
        else { field += ch; }
      }
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }

    // Rimuovi righe completamente vuote
    const cleaned = rows.filter(r => r.some(c => c.trim().length));
    if (!cleaned.length) return { headers: [], rows: [] };

    const headers = cleaned[0].map((h, idx) => h.trim() || `Colonna ${idx + 1}`);
    const dataRows = cleaned.slice(1).map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = (r[idx] || '').trim(); });
      return obj;
    });
    return { headers, rows: dataRows };
  }

  function countChar(str, ch) {
    return str.split(ch).length - 1;
  }

  /* Converte una stringa importo in numero.
     Gestisce sia "1.234,56" (IT) sia "1,234.56" (EN) sia "-45.20". */
  function parseAmount(raw) {
    if (raw == null) return NaN;
    let s = String(raw).trim();
    if (!s) return NaN;

    // Rileva importi negativi tra parentesi: (45,20)
    let negative = false;
    if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }

    // Rimuovi simboli valuta e spazi
    s = s.replace(/[€$£\s]/g, '');
    if (s.startsWith('-') || s.startsWith('+')) {
      if (s[0] === '-') negative = !negative;
      s = s.slice(1);
    }

    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');

    if (lastComma > -1 && lastDot > -1) {
      // Il separatore decimale e' quello piu' a destra
      if (lastComma > lastDot) {
        s = s.replace(/\./g, '').replace(',', '.'); // formato IT: 1.234,56
      } else {
        s = s.replace(/,/g, ''); // formato EN: 1,234.56
      }
    } else if (lastComma > -1) {
      // Solo virgola: se ha 1-2 cifre dopo, e' decimale
      const decimals = s.length - lastComma - 1;
      s = decimals <= 2 ? s.replace(',', '.') : s.replace(/,/g, '');
    }
    // se solo punto, lo lasciamo com'e'

    const n = parseFloat(s);
    if (isNaN(n)) return NaN;
    return negative ? -n : n;
  }

  /* Interpreta una data in vari formati comuni e restituisce YYYY-MM-DD */
  function parseDate(raw) {
    if (!raw) return '';
    const s = String(raw).trim();

    // Gia' in formato ISO YYYY-MM-DD
    let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;

    // Formato IT/EU: DD/MM/YYYY o DD-MM-YYYY o DD.MM.YYYY
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
    if (m) {
      let year = m[3];
      if (year.length === 2) year = '20' + year;
      return `${year}-${pad(m[2])}-${pad(m[1])}`;
    }
    return '';
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  /* Prova a indovinare quali colonne corrispondono a data, descrizione, importo */
  function guessMapping(headers) {
    const guess = { date: '', desc: '', amount: '' };
    const lower = headers.map(h => h.toLowerCase());

    const dateIdx = lower.findIndex(h => /data|date|giorno/.test(h));
    const amountIdx = lower.findIndex(h => /import|amount|saldo|dare|avere|valore|movimento/.test(h));
    const descIdx = lower.findIndex(h => /descr|causal|operazione|dettagl|note|beneficiar/.test(h));

    if (dateIdx > -1) guess.date = headers[dateIdx];
    if (amountIdx > -1) guess.amount = headers[amountIdx];
    if (descIdx > -1) guess.desc = headers[descIdx];

    // Fallback ragionevoli
    if (!guess.date) guess.date = headers[0] || '';
    if (!guess.desc) guess.desc = headers[1] || headers[0] || '';
    if (!guess.amount) guess.amount = headers[headers.length - 1] || '';

    return guess;
  }

  return { parse, parseAmount, parseDate, guessMapping };
})();
