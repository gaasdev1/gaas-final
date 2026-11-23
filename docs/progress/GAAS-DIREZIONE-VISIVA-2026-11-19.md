> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

> Aggiornamento 20 novembre: poster verticale proporzionato e cinque viste verificate nel client autenticato ai viewport richiesti. Match pronto e collaudo fisico restano aperti. [Rapporto e screenshot reali](GAAS-COLLAUDO-VISIVO-2026-11-20.md). La correzione precedente della card a fascia è superata da questo intervento.

<!-- live-layout-fix-20261119 -->
> Aggiornamento urgente: Scopri e Profilo corretti e verificati nelle pagine autenticate desktop. Coda preservata: 0 riconciliate, 1 incerta; READY verificato nella ricerca 32, ora ricerca 34 ACTIVE senza riuso dello stato obsoleto. Telefono e zoom non certificati. Screenshot reali e diagnosi: [GAAS-CORREZIONE-SCOPRI-PROFILO-2026-11-19.md](GAAS-CORREZIONE-SCOPRI-PROFILO-2026-11-19.md). Le tavole isolate sottostanti restano documentazione del precedente sprint.

# GAAS — Cinema da esplorare

**19 novembre 2026.** Nuova composizione delle sei viste implementata. Browser collegato usato per osservare e acquisire le composizioni isolate, anche con poster reali. Non viene certificata l'esperienza iPhone né il percorso autenticato completo.

## Direzione e confronto

La firma comune è fondo quasi nero, lime, tipografia sans-serif di sistema, icone Lucide e superfici contenute. L'identità delle singole funzioni deriva dalla composizione, non da sei varianti dello stesso pannello.

| Vista | Fatto e come | Evidenza e cosa resta |
|---|---|---|
| Scopri | Mazzo con sagome posteriori senza nuove immagini; rimosso margine residuo di 50 unità e vecchia ombra; altezza del poster corretta dopo la verifica con navigazione; primarie cuore/croce, secondarie leggere; invito “Che cosa ti va stasera?” | Osservato a 320/390/430 e altezza 568. A 390×844 metadati e comandi sono visibili insieme. Su altezza ridotta parte della card richiede scorrimento. Gesti fisici e safe area reali non collaudati |
| Chat | Bolle più compatte e ritmo regolare; famiglia esplicita nel composer; suggerimenti pochi e legati al riferimento quando presente; miniatura reale del titolo di contesto con apertura dettaglio | Osservata a 390 e altezza ridotta. Apertura del dettaglio implementata, non provata interattivamente nel renderer statico. Non si dichiara disponibile una scheda per ogni titolo citato: il contratto corrente non garantisce metadati per ogni messaggio |
| Profilo | Identità personale con firma lime, sezioni senza pannelli ripetuti, piattaforme in fascia, matita discreta; chip graditi/evitati/esclusi distinti; impostazioni e giudizi conservati | Osservato a 390 e testo ingrandito simulato a 320. Il nome è stato spostato a tutta larghezza per il testo grande dopo aver osservato una compressione eccessiva. Editor e conferme reali non usati in questa prova |
| Vault | Griglia di poster a due colonne sul telefono, tre su tablet e una con testo ingrandito; titolo e stato sotto; nessun pulsante sovrapposto | Osservato a 320 e 390 con poster reali; operazioni esistenti restano nel dettaglio. Nessun salvataggio o giudizio reale effettuato |
| Per te | Apertura visiva orizzontale, titolo e motivo, quattro alternative leggere con segnalibri laterali; niente cinque pannelli o grandi pulsanti Salva ripetuti | Osservato a 390 e tablet. Ordine e motivazioni dell'app restano quelli ricevuti dal backend; nelle immagini si usano soltanto generi del catalogo, non motivazioni personali inventate |
| Match | Locandina verticale centrale, titolo e motivo, scelta dominante, spiegazione e salvataggio secondari; alternative leggere sotto | Osservato a 390 e tablet con stato isolato. Nessuna sessione reale creata o chiusa per ottenere la schermata; logica e soglie non cambiate |

**Design: ■■■■■■ — 6/6 viste implementate e osservate nelle composizioni isolate.** Non equivale a 6/6 schermate accettate nell'app autenticata o su iPhone.

**Verso la beta: ■■■■■■□□□□□□ — 6/12 aree tecniche della matrice precedente.** Barra invariata: questo sprint non verifica ranking, isolamento fra account, distribuzione o affidabilità di rete.

## Tavola delle sei viste

*Screenshot locale storico non incluso in questo archivio.*

Le immagini sono screenshot browser di un renderer locale. Titoli, locandine, anno e generi provengono da **cinque record esistenti**, letti in una transazione `READ ONLY`, poi terminata senza scritture. Sono stati riutilizzati cinque poster pubblici già referenziati nel catalogo; non è stata eseguita ingestion. L'ordine illustrato non costituisce una raccomandazione o un Match reale.

Profilo, preferenze, giudizi, conversazione e stato della selezione nelle immagini sono fixture di test, senza identità o conversazioni dell'account. Gli handler di rete del renderer sono bloccati. Queste fixture non sono importate nell'app né presenti nei bundle controllati.

Le composizioni includono il componente NavigationBar usato nell'app, con spazio superiore e inferiore di test. **Chat è un modal a schermo intero e mantiene la navigazione nascosta**, come nel prodotto; il composer occupa lo spazio inferiore. Gli inset del renderer sono riservati esplicitamente, non misure del dispositivo fisico. Scopri e Match sono composizioni dei componenti reali con stato isolato, non sessioni autenticate. Profilo, Vault e Per te usano le pagine reali con dati di query sostituiti soltanto nel processo di test.

Dettagli ingrandibili: Scopri (riferimento locale), Chat (riferimento locale), Profilo (riferimento locale). Altre viste: Vault (riferimento locale), Per te (riferimento locale), Match (riferimento locale).

*Screenshot locale storico non incluso in questo archivio.*

Il confronto usa le immagini precedenti realmente conservate: prima poster sintetici e assenza della navigazione, dopo poster reali e composizione completa. Non è un confronto a parità di contenuto o una misura di prestazioni. Sul Profilo si vede la rimozione dei pannelli e dei grandi pulsanti Modifica; su Scopri mazzo, azioni e navigazione compongono un unico spazio.

## Componenti e file coinvolti

Repository: `<WORKSPACE>`, ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`. Nessun AGENTS.md applicabile trovato. Stato Git iniziale conservato, senza reset o cambio ramo. Sorgenti precedenti copiati per il confronto senza file di credenziali; censimento `gaas-design-before-20261119.json`. Nessun file censito eliminato e nessun sorgente backend modificato.

- `frontend/config/visual.ts`: palette consolidata sui token esistenti. `theme.ts` resta un alias dello stesso sistema, senza terzo tema.
- `frontend/components/MobileUI.tsx`: sezioni leggere, chip con significato, Poster, LibraryPoster, EditorialHero, QuietAction; righe compatte con salvataggio separato dal tocco sul dettaglio.
- `frontend/components/DiscoverCard.tsx`, `DecisionActions.tsx`: mazzo, leggibilità e proporzioni, comandi differenziati. Il fondale nel Feed resta fermo mentre la card segue il gesto esistente. Nessun titolo successivo simulato o immagine aggiuntiva per la profondità.
- Nuovo `frontend/components/DiscoverChrome.tsx`: header e invito chat condivisi fra app e renderer, stessi callback del Feed.
- Nuovo `frontend/components/NavigationBar.tsx`: quattro sezioni, etichette, stato attivo, inset; conserva emissione dell'evento tabPress, prevenzione della navigazione e tabLongPress nell'integrazione.
- `frontend/components/MatchSelection.tsx`, `DiscoveryChat.tsx`: composizioni distinte e riferimenti di contesto apribili, senza nuovi endpoint o modifiche al protocollo AI.
- `frontend/app/tabs/feed.tsx`, `profile.tsx`, `favorites.tsx`, `search.tsx`, `_layout.tsx`: integrazione delle composizioni; gestori di decisione, consenso e salvataggio conservati.
- `frontend/app/_layout.tsx`: famiglia dei controlli web esplicita e sfondo dai token; ciclo Auth e query invariati.
- Nuovi `frontend/tests/design-render.cjs`, `navigation-bar.test.cjs`: fixture confinate ai test e regressioni della barra. `visual-render.cjs` precedente conservato.

Non sono stati modificati backend, ranking, soglia, schema, policy, configurazione DB o certificati. Nessuna chiamata AI, decisione, salvataggio o sessione reale creata per la prova. Questo sprint non certifica idempotenza e non chiude il caso storico LONG_VIEW + Like con doppio aggiornamento del gusto: resta una verifica funzionale separata. Nessun acquisto, nuova dipendenza, migrazione, ingestion, push o deploy.

## Verifiche e correzioni osservate

- **TypeScript passato** dopo le ultime modifiche. **53 test frontend passati**, inclusi contrasto dei token, sessione, coda, salvataggio, invalidazioni e due prove della barra: nessuna navigazione durante il render, selezione e pressione lunga distinte.
- **Build desktop e telefono completate**, con export Expo separati e cache ricostruita. Nessuna suite backend completa eseguita per modifiche soltanto frontend.
- Browser collegato: sei viste a 390×844; Scopri a 320/430 e 390×568; Vault a 320; Profilo con testo ingrandito simulato; Chat a 390×568; Per te e Match su tablet a 768×900. Screenshot conservati nella cartella `gaas-design-previews-20261119`.
- Audit DOM dei casi esaminati: nessuna eccedenza orizzontale e nessun controllo analizzato sotto 44 unità. Non è una verifica automatica di tutte le sovrapposizioni o di ogni combinazione possibile di dati.
- Durante il controllo è stata riprodotta e corretta l'eccessiva altezza di Scopri con navigazione presente. Il Profilo con testo grande è stato corretto e osservato nuovamente dopo la modifica.
- Il composer espone nella CSS calcolata la stessa famiglia sans-serif di sistema, 16px e peso normale. Nessun font remoto necessario. La CSS calcolata non identifica da sola il file di font effettivamente selezionato da ogni sistema; la resa iOS e gli eventuali artefatti di glifi restano da osservare fisicamente.
- Screenshot ottenuti attraverso lo strumento browser collegato; gli override temporanei del viewport sono stati ripristinati. Nessun uso della sessione reale per queste immagini.
- Nessun segreto fra i valori delle sette variabili private controllate nei bundle; nessuna delle stringhe identificative delle fixture controllate presente negli export.

Log: `gaas-design-typecheck-20261119.log`, `gaas-design-tests-20261119.log`, `gaas-design-build-20261119.log`, `gaas-design-phone-build-20261119.log`. Audit: `gaas-design-previews-20261119/main-audits.json` e `responsive-audits.json`.

## Preview e limiti operativi

**PC: http://localhost:8081**, HTTP 200 con documento identico all'export finale. Backend locale riavviato con creazione automatica tabelle disabilitata; `/health` HTTP 200. I servizi precedenti non risultavano più in ascolto. L'interprete della venv di audit è stato riallineato al runtime già installato dopo il cambio della versione desktop, senza installare pacchetti o modificare configurazione applicativa.

La build telefono è compilata e i file statici della cartella già prevista sono aggiornati conservando gli asset precedenti. **La preview HTTPS iPhone precedente non rispondeva e non è stata rigenerata:** il processo previsto ricrea un certificato temporaneo e questo mandato vieta modifiche ai certificati. Il vecchio indirizzo HTTPS non viene presentato come preview attiva.

Ancora da verificare su telefono fisico: tastiera, viewport Safari dinamico, safe area effettive, ingrandimento testo reale, gesti e ritorno naturale della card, focus e modali. Anche navigazione e apertura del dettaglio nel client autenticato richiedono il collaudo interattivo finale; le composizioni statiche non provano i callback.

**Unico prossimo intervento minimo:** collaudare in sola consultazione la nuova build sull'iPhone tramite una preview sicura disponibile, senza nuovi swipe o salvataggi. Non estendere automaticamente il lavoro a ranking, soglie o certificati. Criterio: poster/metadati raggiungibili, azioni e barra mai coperte, composer utilizzabile con tastiera, nome e chip leggibili con testo grande. Se manca ancora la preview sicura, documentare quel prerequisito separatamente prima di intervenire sui certificati.
