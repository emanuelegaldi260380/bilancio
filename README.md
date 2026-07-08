# Bilancio Familiare

Applicazione web semplice per tenere sotto controllo il bilancio della tua famiglia:
conti correnti, carte di credito, contanti e tutte le entrate/uscite.

Dai in input i dati dei tuoi conti (manualmente o importando un file CSV della banca)
e l'app calcola e aggiorna automaticamente il bilancio familiare.

## Caratteristiche

- **Conti e carte** — gestisci conti correnti, carte di credito/debito, contanti e conti risparmio, ognuno con il proprio saldo.
- **Movimenti** — registra entrate e uscite, con categoria, data e descrizione. Filtri per conto, categoria, tipo e ricerca testuale.
- **Riepilogo (dashboard)** — patrimonio totale, entrate/uscite del mese, saldo mensile, spese per categoria e ultimi movimenti.
- **Importazione CSV** — carica i file esportati da banca o carta di credito; l'app riconosce automaticamente le colonne (data, descrizione, importo) e i formati di data/importo italiani ed esteri.
- **Dati sul tuo computer** — tutto è salvato nel browser (localStorage). Nessun dato viene inviato a internet, nessun account richiesto.
- **Tema chiaro/scuro** automatico e interfaccia responsive (funziona anche da telefono).

## Come si usa

Non serve installare nulla. È sufficiente aprire il file `index.html` con un browser
(doppio clic sul file, oppure trascinalo nel browser).

In alternativa, per un'esperienza migliore, puoi avviare un piccolo server locale:

```bash
# Con Python (già installato su Mac/Linux)
python3 -m http.server 8000
# poi apri http://localhost:8000 nel browser
```

### Primi passi

1. Vai su **Conti e carte** e aggiungi i tuoi conti con il saldo attuale.
2. Aggiungi i **Movimenti** manualmente, oppure vai su **Importa** per caricare un CSV della banca.
3. Guarda il **Riepilogo** per vedere il bilancio familiare aggiornato.

## Struttura del progetto

```
index.html      Struttura della pagina
css/styles.css  Stile e temi (chiaro/scuro)
js/data.js      Dati, salvataggio e funzioni di supporto
js/csv.js       Lettura e interpretazione dei file CSV
js/app.js       Interfaccia: navigazione, rendering ed eventi
```

## Note tecniche

- Nessuna dipendenza esterna: solo HTML, CSS e JavaScript puro. Funziona anche offline.
- I dati sono salvati nel `localStorage` del browser che usi. Se cambi browser o cancelli
  i dati di navigazione, i dati del bilancio non saranno più disponibili.
- Importi in Euro (€), formattazione in stile italiano.
