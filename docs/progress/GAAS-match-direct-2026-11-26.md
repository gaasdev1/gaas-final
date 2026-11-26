# GAAS — Match diretto, senza passaggio intermedio

## Velocità aggiornata su richiesta dell'utente

L'utente ha osservato la scena e richiesto di rallentarla. Riproduzione portata
da 1750 a **3000 ms**, mantenendo proporzioni e sincronizzazione di tutte le fasi.
`cinematic.reveal` resta la scala interna della composizione; `revealDuration`
è la durata effettiva. Il clock Reanimated e i timer dei gruppi usano lo stesso
rapporto: nessuna chiusura anticipata a 1,75 secondi. Nessuna pausa aggiunta a fine
scena. Skip e movimento ridotto conservati, nessun registro azzerato per ripetere
un Match già visto. I riferimenti a 1750 ms sotto descrivono la versione precedente.

166 test e TypeScript superati. La prova di lifecycle controlla ora esplicitamente
che a 1800 ms la scena sia ancora in corso e non registrata come completata, e
che termini entro 3050 ms. Modificati soltanto `services/cinematic-motion.ts`,
`components/MatchCinema.tsx`, i due test pertinenti e la documentazione.
Il riscontro dell'utente riguarda la velocità precedente; la nuova durata non
è stata osservata direttamente attraverso Computer Use.

Export rallentati riusciti e preview aggiornata: desktop
`frontend/build/match-slower-20261126`, bundle
`entry-33632e8ddcd5c9a93c7254c96c2a2057.js`; telefono
`frontend/build/match-slower-phone-final-20261126`, bundle
`entry-402de691199feb23ed38988a571eb09d.js`. Indice e bundle serviti via HTTP
corrispondono byte per byte; mock e vecchio comando assenti. Il primo export
telefono ha incontrato EPERM nella creazione degli asset; export finale riuscito
in nuova cartella con directory degli asset predisposte, senza cancellazioni.
Artefatti: `gaas-match-slower-20261126`.

Richiesta vincolante: nessun «Vedi le proposte», nessun riquadro READY come
ingresso al risultato. Alla disponibilità del Match confermato deve aprirsi
direttamente la scena cinematografica, quindi il risultato con scelta esplicita.

## Modifiche

- Eliminati ReadySignal e ProposalsLink dal percorso di produzione Scopri.
- Eliminato il pulsante e il relativo contratto presentazionale dalla Chat.
- Un risultato confermato chiude la Chat per presentare la scena, senza cancellare
  la bozza. Non occorre chiuderla per raggiungere un pulsante alternativo.
- Il risultato non aspetta il caricamento del Feed: usa le proposte finali già
  confermate della sessione, anziché dipendere dalla disponibilità della card successiva.
- Rimosso l'export ProposalsLink dal componente condiviso; fixture adeguata,
  senza introdurre il comando altrove nell'app.
- Il registro non può più bloccare l'apertura di un risultato valido:
  distingue apertura della schermata e ripetizione dell'animazione.
- Nessun marker scritto durante la preparazione. Se la lettura dello storage
  fallisce, il risultato si apre ugualmente e può mostrare la scena.
- La ricezione/completamento della scena viene registrata soltanto alla fine,
  su skip esplicito o nella presentazione accessibile con movimento ridotto.
  Abbandono della schermata prima del termine non viene registrato come visto.
- Le vecchie chiavi «claim» restano intatte: non provano il completamento di
  una scena e non sono usate come tale. La chiave di completamento è separata
  per account/sessione/revisione. Nessuna cancellazione o reset.
- Un completamento già registrato apre il risultato statico, senza ripetere
  automaticamente la scena. «Continua a esplorare» non crea un ciclo di aperture
  durante la stessa permanenza nella schermata.

Timeline premium invariata: 1750 ms, oscuramento, luce lime, annuncio, morph,
rotazione Y fino a 68°, riflesso diagonale, quindi azioni. Reanimated 3.16.7 ed
Expo LinearGradient esistenti; nessuna installazione o aggiornamento Skia.
Fonti e licenze nel [rapporto premium](GAAS-premium-match-2026-11-26.md).

## File

- `frontend/app/tabs/feed.tsx`
- `frontend/components/DiscoverChrome.tsx`
- `frontend/components/DiscoveryChat.tsx`
- `frontend/components/MatchCinema.tsx`
- `frontend/components/MatchSelection.tsx`
- `frontend/services/match-presentation.ts`
- `frontend/tests/premium-match.test.cjs`
- `frontend/tests/cinematic-motion.test.cjs`
- `frontend/tests/visual-layout.test.cjs`
- `frontend/tests/motion-harness.tsx`
- Rapporto e `docs/STATUS.md`.

Modifiche precedenti preservate. Nessun intervento su backend, criteri del Match,
ranking, soglie, Auth, ricevute o dati applicativi; nessuno swipe reale generato.

## Verifica

166 test frontend passati, inclusi nuovi controlli su preparazione senza scrittura,
fallimenti dello storage, apertura con completamento esistente, completamento
solo a termine/skip e abbandono senza ricevuta. TypeScript passato.
Sono prove isolate, non un'osservazione dell'interfaccia autenticata.

La nuova build deve essere controllata per assenza del testo «Vedi le proposte»
nel bundle, presenza della scena e corrispondenza dell'export effettivamente
servito. Artefatti in `gaas-match-direct-20261126`.

Controlli finali superati: il bundle servito è
`entry-05879eb9b053833cd79db14eb6f89180.js`, da
`frontend/build/match-direct-20261126`. Il testo del vecchio comando è assente,
la scena IT'S A MATCH è presente e indice/JavaScript restituiti via HTTP
coincidono con l'export. Preview aggiornata su `http://localhost:8081`.
Mock e identità di fixture assenti dal bundle di produzione.

Export telefono finale riuscito in
`frontend/build/match-direct-phone-final-20261126`, bundle
`entry-72f919cb84e2bc456dc60baa7590636b.js`. Il primo tentativo di riscrivere
la cartella mobile precedente aveva prodotto EPERM durante mkdir degli asset;
risolto esportando in una nuova cartella, senza cancellare file o cambiare codice.
La cache usata nell'ultimo export apparteneva alla stessa versione dei sorgenti
e alla stessa configurazione pubblica telefono. Non è una prova su iPhone.

Il collaudo visivo reale resta aperto: Computer Use ha rifiutato il precedente
accesso per limite d'uso e non è stato aggirato. Nessun nuovo screenshot o video
viene attribuito a questa versione. Nessuna dichiarazione di riuscita visiva
viene dedotta dal numero di test.

## Mappa

| Parte | Stato |
|---|---|
| Rimozione del passaggio intermedio | Implementata |
| Registro scritto dopo la presentazione | Verificato in isolamento |
| Scena premium e scelta esplicita | Conservate |
| Collaudo effettivo web / iPhone | Aperto |

Codice: `[██] 2/2` (percorso diretto + lifecycle).
Collaudo visivo: `[░░] 0/2` (web reale + iPhone). Nessuna percentuale globale beta.

Prossimo intervento unico: osservare la scena completa sulla sessione READY reale
già esistente nella build finale, senza nuovi swipe, reset o scelta automatica.
