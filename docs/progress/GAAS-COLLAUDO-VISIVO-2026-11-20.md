> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — proporzioni e collaudo dell’app reale

20 novembre 2026. Il poster non viene più compresso in una fascia. Verifica nell’app autenticata, con catalogo e conversazione esistenti, senza nuove decisioni o salvataggi. **Chiusura parziale:** cinque viste reali controllate; Match pronto, testo ingrandito reale e tastiera iPhone restano da verificare.

## Mappa del lavoro

| Area | Fatto e come | Non ancora verificato |
|---|---|---|
| Scopri | Rapporto del poster 2:3, immagine contenuta, larghezza proporzionata allo spazio misurato; minimo 260 e massimo 360 px. Header e card nello stesso scorrimento; azioni e chat nel flusso, barra separata. Titolo chiaro su pannello scuro. | Titolo eccezionalmente lungo e testo ingrandito nel client reale; stato senza coda e coda lunga nel contenitore autenticato. |
| Profilo | Corpo desktop 620 px, gap 24 px; chip informativi privi di aspetto e ruolo di pulsante; modifica accanto alle sezioni. Liste espanse, fondo pagina ed editor aperto/chiuso senza salvare. | Testo ingrandito sul telefono fisico. |
| Chat | Bolle contrapposte, testo 16, secondario 14, riferimento secondario con possibilità di cambiare argomento; composer limitato a 112 px. Bozza esistente preservata, nessun invio. | Tastiera software iPhone; composer vuoto iniziale nel client reale, perché la bozza non è stata cancellata. |
| Per te | Prima proposta distinta, alternative compatte; una locandina senza immagine panoramica conserva il formato verticale. Titolo lungo reale osservato. | Varianti vuoto/errore e fallback verticale osservati soltanto nei controlli locali. |
| Vault | Griglia reale di poster verticali; aperto e chiuso un salvato senza modificarlo. | Una colonna con testo realmente ingrandito sul dispositivo. |
| Match | Conservata gerarchia già implementata: prima proposta, alternative e azione primaria. | La sessione reale è ACTIVE/“Esplora”: non c’è accesso a un risultato pronto. Non sono state create decisioni per produrlo. |

**Beta tecnica: ■■■■■■□□□□□□ — 6/12 aree della matrice precedente, invariata.** È una misura ereditata delle aree tecniche, non una percentuale di qualità estetica o di prontezza al lancio. Questo passaggio non certifica distribuzione o beta completa.

## Difetti riprodotti e correzioni

1. Il calcolo precedente riduceva soltanto l’altezza, fino a circa 204 px, mantenendo una card larga. Ora lo spazio centrale determina insieme larghezza e altezza attraverso il rapporto 2:3. Sotto il minimo leggibile la pagina scorre; il poster non diventa una fascia.
2. La prima revisione verticale lasciava ancora il titolo sotto il bordo dell’area visibile a 390×844. Il collaudo reale l’ha rilevato: la larghezza proporzionale ha risolto anche questo caso, mantenendo il titolo e il dettaglio prima dei comandi.
3. Con testo ordinario, titolo e metadati hanno un pannello inferiore molto scuro. Con fontScale maggiore di 1,3 il testo passa nel flusso e può espandersi, senza sovrapporsi ai comandi. Non viene cambiato il contenuto del catalogo.
4. Nell’editor piattaforme a 320 px le etichette lunghe oltrepassavano il contenitore. Il componente effettivo è `DiscoveryPreferences`, distinto dai chip del Profilo: larghezza massima e restringimento del testo permettono il ritorno a capo. Handler, consenso, versioni e invalidazioni restano invariati.
5. Sincronizzazione e accesso alla selezione condividono una zona. Rimangono visibili gli errori reali e le operazioni esistenti. Nessuna richiesta incerta è stata reinviata dall’operatore.

Il caso a 390×844 misura circa 268×402 px per il poster; il pulsante dettagli termina a y=602, mentre Interesse inizia a y=624. Il confronto deve includere anche le immagini: questi numeri da soli non certificano il risultato.

## Misure e spazio disponibile

Misure DOM del client autenticato, scala del visual viewport 1, DPR circa 1. Nessun ridimensionamento per far entrare il contenuto negli screenshot.

| Viewport CSS | Poster misurato | Comportamento |
|---|---|---|
| 320×568 | 260×390 | Scorrimento necessario; fondo, titolo e dettaglio osservati dopo scorrimento. |
| 390×844 | 268×402 | Titolo, dettaglio, azioni, chat e navigazione visibili insieme. |
| 430×932 | 326,7×490 | Composizione completa, senza overflow orizzontale. |
| 768×1024 | 360×540 | Poster limitato; non si estende alla larghezza del tablet. |
| 1024×768 | 260×390 | Fondo raggiungibile con scorrimento. |
| 1280×800 | 260×390 | Corpo Scopri limitato a 440 px; dettaglio raggiungibile con breve scorrimento. |

Il calcolo usa l’altezza effettiva dello scroller, sottrae l’header misurato e gli spazi del contenuto, quindi ricava la larghezza dal rapporto 2:3. Esempio 390×844: navigazione 72 px; comandi e chat hanno spazio proprio. L’avviso occupa lo spazio realmente richiesto, anche quando va a capo. Il minimo di 260 px impedisce che un viewport basso comprima ulteriormente il poster: lo scorrimento assorbe la differenza.

Profilo: larghezza del corpo 320/390,4/430,4 sui tre telefoni, poi 620 px su tablet e desktop; padding 16 e gap 24 px. Chat: font input 16 px; con la bozza preesistente il composer misura 112 px e termina 12 px prima del fondo in tutti i sei viewport. Questo non simula una tastiera iOS aperta.

I file JPEG nativi di alcuni viewport sono alti un pixel meno della misura CSS, per arrotondamento del browser: ad esempio 390×843 per viewport CSS 390×844. I file non sono stati allungati per nascondere la differenza. Tavole e fogli di confronto sono composizioni derivate, separate dalle catture native.

## Evidenze e comprensibilità

Cartella: catture e misure (riferimento locale). Tavola dello stato reale (riferimento locale): cinque screenshot dell’app; il sesto riquadro dichiara Match non verificabile. Non è un risultato sintetico presentato come reale.

Prima/dopo alla stessa dimensione 870×667 e con la stessa card (riferimento locale). Nel “dopo” la pagina è scorsa per mostrare il fondo: il viewport basso richiede scorrimento e non viene presentato come una composizione interamente visibile all’apertura. Sono disponibili anche le catture native iniziali e dopo scorrimento.

- Scopri 390 (riferimento locale), 320 dopo scorrimento (riferimento locale), desktop (riferimento locale).
- Profilo 390 (riferimento locale), fondo 320 (riferimento locale), editor 320 (riferimento locale).
- Chat (riferimento locale), Per te (riferimento locale), Vault (riferimento locale), salvato aperto (riferimento locale).
- Misure Scopri (riferimento locale), Profilo (riferimento locale), Chat (riferimento locale).

Ispezione dell’operatore, non studio con partecipanti: trovati e aperti i dettagli della card; distinti cuore/Interesse, segnalibro/Salva e occhio/Già visto tramite icone, etichette e nomi accessibili; Chat aperta e chiusa senza modificare la bozza; editor piattaforme aperto e chiuso senza selezionare servizi; salvato aperto senza cambiarne lo stato. Prima proposta Match: non verificabile nello stato reale.

Le motivazioni osservate in Per te sono quelle restituite dal backend. La conversazione storica contiene ancora risposte che chiedono ripetutamente come procedere: non è una qualità conversazionale risolta da questo intervento grafico.

## Riferimenti e adattamenti

| Riferimento ufficiale | Evidenza osservata | Problema GAAS | Adattamento |
|---|---|---|---|
| [Tinder, presentazione 2017](https://www.tinderpressroom.com/tap-into-a-new-look-on-tinder) | Immagine ufficiale ispezionata: card dominante, dettagli e azioni separati. È una presentazione storica, non una prova interattiva dell’app attuale. | Poster ridotto a fascia e gerarchia debole. | Poster verticale protagonista, dettagli accessibili, decisioni distinte. Nessuna copia di asset o semantica del prodotto. |
| [Letterboxd, scheda dello sviluppatore](https://apps.apple.com/us/app/letterboxd/id1054271011) e [watchlist](https://support.letterboxd.com/hc/en-us/articles/15179261056143-What-s-the-difference-between-my-lists-and-my-watchlist) | Documentazione distingue film da guardare, giudizi e stato guardato. Immagine mobile ufficiale non recuperata: nessuna geometria viene attribuita a uno screenshot non visto. | Azioni personali facilmente confondibili. | Vault a poster e nomi delle azioni distinti; non viene copiata la rimozione automatica dalla watchlist. |
| [Apple Messaggi, guida](https://support.apple.com/en-gb/guide/iphone/iph82fb73ba3/27/ios/27) | Illustrazione ufficiale ispezionata: bolle contrapposte e composer sotto la conversazione. | Chat simile a una sequenza di pannelli. | Bolle compatte e composer separato; suggerimenti facoltativi; riferimento secondario. |
| [My Netflix, presentazione 2023](https://about.netflix.com/en/news/introducing-my-netflix-a-one-stop-shop-for-series-and-movies-you-want-to) | Testo ufficiale descrive accessi a salvati e attività personale. L’immagine esaminata è un’illustrazione promozionale, non una schermata funzionale. | Profilo poco organizzato intorno alle raccolte personali. | Sezioni brevi e accessi riconoscibili a piattaforme, gusti e guardati. |

[Tuch et al., 2012](https://research.google/pubs/the-role-of-visual-complexity-and-prototypicality-regarding-first-impression-of-websites-working-towards-understanding-aesthetic-judgments/): complessità visiva e familiarità della struttura influenzano i primi giudizi estetici sulle pagine studiate. Non dimostra usabilità o gradimento di GAAS. Scelta progettuale: ridurre blocchi concorrenti e rendere riconoscibili card, conversazione e raccolte.

[Willemsen, Graus e Knijnenburg, 2016](https://research.tue.nl/en/publications/understanding-the-role-of-latent-feature-diversification-on-choic/): negli esperimenti sul cinema, piccoli insiemi diversificati possono ridurre la difficoltà percepita della scelta mantenendo soddisfazione. Non prescrive tre proposte né autorizza modifiche al ranking. Qui si conserva la selezione esistente, distinguendo visivamente prima proposta e alternative.

[Amershi et al., 2019](https://www.microsoft.com/en-us/research/project/guidelines-for-human-ai-interaction/overview/): linee guida validate per interazione iniziale, uso, errori e cambiamenti nel tempo. Applicazione progettuale: mantenere controllo, errori comprensibili e recupero dello stato, senza trasformare un esito incerto in un falso successo.

Dimensioni, spaziature, larghezze e colori restano scelte GAAS da verificare; non sono misure ricavate dai tre studi.

## Verifiche, limiti e conservazione

- TypeScript: passato. Test frontend: **64/64**, di cui cinque controlli strutturali aggiunti per poster, testo grande, chip, fallback editoriale e Chat. Nessun browser, database o modello chiamato dai test. Log test (riferimento locale).
- Export Expo finale: passato. Log build (riferimento locale). Test e build non certificano da soli l’accettazione estetica.
- Scopri, Profilo e Chat: sei viewport reali misurati e catturati. Anche Per te e Vault sono stati catturati negli stessi sei viewport; dettagli e editor verificati come indicato sopra. Nessun overflow orizzontale del documento osservato.
- Poster chiaro nel Vault, poster più scuro e titolo lungo in Per te; testo Scopri su pannello scuro. La variante di Scopri con un’altra locandina e il caso eccezionalmente lungo rimangono controlli aggiuntivi locali.
- Vuoto, errore, caricamento, coda lunga e testo 1,6×: fixture locali di supporto, non una matrice completa accettata dell’app autenticata. Caricamento e avviso reale sono stati osservati; non sono stati indotti errori o alterate ricevute per produrre screenshot.

| Caso | Esito | Limite |
|---|---|---|
| Cinque viste, sei viewport | Passato per la verifica eseguita | Su altezza bassa il fondo richiede scorrimento; fotografie e misure ispezionate insieme. |
| Editor e liste lunghe | Passato | Etichetta lunga dell’editor a 320 px: pulsante 240,8×69,6 px, nel contenitore di uguale larghezza; nessun salvataggio. |
| Card, salvato e Chat aperti/chiusi | Passato | Ispezione dell’operatore, nessuna azione decisionale. |
| Primo risultato Match | Non verificabile | Sessione reale non pronta. |
| Testo grande e tastiera fisici | Non verificato | La simulazione strutturale non sostituisce il dispositivo. |
| Vuoto/errore/coda lunga in tutte le viste reali | Non verificato | Non sono stati forzati stati o cambiati dati per completare la matrice. |

- La UI mostra ancora **1 scelta da verificare**. Nessuna rimozione, ripetizione o nuova decisione; nessuna nuova decisione riconciliata certificata in questo passaggio. La diagnosi precedente della voce incerta resta nel rapporto del 19 novembre.
- Nessun cambiamento funzionale al backend, ranking, soglie, sessioni, schema, policy o dati. Nessuna ingestion, chiamata AI, migrazione, push o deploy. Il problema storico LONG_VIEW + Like non viene dichiarato risolto da questo intervento.
- Base conservata: ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`; modifiche locali preesistenti mantenute. Copie dei soli file sorgente coinvolti e diff rispetto all’inizio in `gaas-visual-audit-20261119`, senza copie di credenziali.
- Avvio: ripristinato il riferimento del virtualenv al runtime Python installato; backend dalla radice con `--app-dir backend` e `DATABASE_CREATE_TABLES=false`. La prima partenza dalla directory sbagliata è stata corretta. `/health/db`: HTTP 200, `ok=true`. Nessuna modifica a `.env` o certificati.
- La precedente indisponibilità del controllo browser e il blocco temporaneo di approvazione sono rientrati. Un successivo controllo ha rifiutato screenshot grezzi del Profilo: le nuove catture sono oscurate in memoria prima della scrittura; i file intermedi precedenti sono stati ripuliti. L’oscuramento riguarda esclusivamente l’identità negli artefatti, non la pagina o i dati.

File di prodotto coinvolti: `frontend/app/tabs/feed.tsx`; `frontend/components/DiscoverCard.tsx`, `DiscoverChrome.tsx`, `DecisionQueueNotice.tsx`, `MobileUI.tsx`, `DiscoveryChat.tsx`, `DiscoveryPreferences.tsx`. Solo presentazione e misure locali. File di verifica: `frontend/tests/visual-layout.test.cjs`, `frontend/tests/design-render.cjs`.

## Un solo prossimo intervento

Completare il collaudo fisico iPhone con testo ingrandito e tastiera: aprire dettagli, Chat e piattaforme; verificare ultimo messaggio, composer e fondo pagina senza swipe, invii o salvataggi. Accettazione: nessun controllo tagliato o coperto, bozza invariata dopo chiusura della Chat, editor sempre richiudibile. Il Match verrà accettato soltanto quando esisterà una selezione reale pronta, senza produrla artificialmente per la verifica grafica.
