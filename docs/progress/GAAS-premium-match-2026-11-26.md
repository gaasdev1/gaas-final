# GAAS — correzione del reveal reale del Match

## Riesito: problema ancora aperto

Dopo la consegna l'utente segnala nuovamente soltanto il riquadro sul PC.
Il reveal **non è verificato funzionante nell'app reale**. Nessuna ulteriore
correzione funzionale è stata applicata senza identificare il punto di blocco.

Ricontrollato via HTTP: la preview restituisce ancora il bundle finale
`entry-c1042ef1c90186832f4ce426a9bf19df.js`. Questo non dimostra che la scheda
già aperta abbia ricaricato ed eseguito quel bundle.
Lettura mirata in transazione READ ONLY dell'account di test precedentemente
documentato: nella revisione corrente una sessione READY, readiness true,
result_kind adaptive, tre ID finali e nessun contenuto scelto. L'identità
attualmente aperta nel browser non è stata accertata con questa lettura.
Nessun registro locale o dato è stato cancellato e nessun nuovo swipe generato.

Richiesta di chiarimento mirata: dopo ricarica, il click su «Vedi le proposte»
mostra la scena oppure apre direttamente il risultato? Serve per distinguere
trigger automatico, versione eseguita e soppressione della presentazione.
Computer Use resta bloccato dal limite d'uso già documentato.

## Perché compariva soltanto il riquadro

La causa dimostrata nel collegamento del codice era in `app/tabs/feed.tsx`:
il passaggio della sessione confermata a READY rendeva visibile `ReadySignal`,
il piccolo avviso «Le tue proposte sono pronte». Non apriva `MatchSelection`.
La precedente animazione era raggiungibile soltanto premendo «Vedi le proposte»
ed era comunque confinata al contenitore del risultato, senza oscuramento
dell'interfaccia o annuncio IT'S A MATCH. Le prove precedenti non certificavano
il percorso automatico richiesto dall'utente.

Non viene attribuita al problema una causa GPU, di Skia o del database.
L'osservazione dell'utente è la prova del comportamento reale; questa diagnosi
del collegamento è basata sui file, non su un nuovo collaudo browser.

## Correzione implementata

- `feed.tsx` presenta automaticamente un risultato già confermato dal backend,
  usando la validazione corrente `resultAvailable`: sessione READY, revisione
  corrente, contenuti finali presenti, readiness non falsa. Risultati esplorativi
  e CHOSEN non vengono annunciati come nuovi Match.
- Non si deduce READY dal numero di swipe o dalla sola coda locale. Nessuna
  modifica a ranking, soglia, sessioni, ricevute o comportamento del backend.
- La presentazione aspetta che Chat, aiuto, criteri o dettaglio aperti siano
  chiusi. Cambio account, sessione, revisione o uscita impediscono applicazioni
  tardive del claim locale.
- Registro di presentazione esistente riusato con chiave versionata
  `gaas_match_cinema_v2:owner:session:revision`. Non sono cancellate le chiavi
  precedenti, né dati o ricevute. Un READY esistente può vedere una volta la
  nuova presentazione; una scelta già CHOSEN resta storica. Dopo «Continua a
  esplorare», la stessa scena non si riapre automaticamente.
- Se lo storage non consente il claim, il risultato resta raggiungibile dal
  comando precedente. Nessun errore di storage diventa un successo simulato.

`PremiumMatchReveal` è un Modal reale montato da `MatchSelection`, sopra tutta
l'interfaccia, usando lo stesso titolo al primo posto restituito dalla sessione.
È una proposta, non una scelta salvata: nessun comando choose viene eseguito
dalla scena, dai timer o dall'apertura automatica.

La scena è guidata dal clock Reanimated già esistente, lungo **1750 ms**:

| Fase nominale | Effetto |
|---|---|
| 0–150 ms | L'interfaccia si oscura |
| 70–1390 ms | Luce lime con una sola intensificazione e dissolvenza |
| 160–370 ms | Compare IT'S A MATCH con scala e traslazione |
| 420–680 ms | Superficie illuminata in rotazione Y fino a 68° |
| 500–1150 ms | La superficie cambia proporzioni e diventa poster verticale |
| 670–930 ms | L'artwork reale prende il posto della superficie luminosa |
| 680–1260 ms | Rotazione ritorna con overshoot contenuto a −8°, poi 0° |
| 1140–1500 ms | Un solo riflesso diagonale attraversa il poster |
| 1460–1680 ms | Titolo della proposta |
| 1750 ms | La scena si chiude; restano le azioni del risultato esistente |

Niente confetti, nuovi sensori, loop, richieste AI o attese artificiali di rete.
La geometria usa il viewport misurato e la safe area; il contenuto può scorrere
se il testo è grande. Il poster usa contain e rapporto 2:3. Un asset assente
mostra il titolo reale e un fallback, non un poster inventato.
«Mostra risultato», Back e accessibilità possono saltare la scena. Movimento
ridotto porta direttamente al risultato e non viene forzatamente disabilitato.
Il limite di 1750 ms è la durata nominale del clock, non una garanzia sui tempi
del dispositivo o sul caricamento di una locandina remota.

## File di questo intervento

- `frontend/app/tabs/feed.tsx`: collegamento automatico, claim e controlli di ambito.
- `frontend/components/MatchSelection.tsx`: monta il reveal per la proposta reale.
- `frontend/components/PremiumMatchReveal.tsx`: nuova scena sovrapposta.
- `frontend/services/cinematic-motion.ts`: `premiumMatchFrame`, sola geometria.
- `frontend/services/match-presentation.ts`: chiave e guardia presentazionale.
- `frontend/tests/premium-match.test.cjs`: tre test mirati.
- `frontend/tests/visual-layout.test.cjs`: due prove strutturali del Modal/fallback.
- Rapporto e `docs/STATUS.md`.

Tutte le modifiche preesistenti conservate. Ramo
`codex/beta-ui-2026-11-25`, base `58a8564ddb3d59e867124cfa0272eb5d6b109da7`.
I file del backend, dei contratti, di Auth, della coda, di ranking/soglie e delle
dipendenze non sono stati modificati. Nessun commit, push, deploy o migrazione.

## Sorgenti e compatibilità

Consultati i riferimenti richiesti:
[Revolut Card Ready](https://60fps.design/shots/revolut-card-ready-animation),
[CRED Deal Unlocked](https://60fps.design/shots/cred-deal-unlocked-card-animation),
[Revolut Sweep Morph](https://60fps.design/shots/revolut-single-use-pulse-card-sweep-morph-animation).
Lettura delle pagine e delle descrizioni disponibili; non viene dichiarata una
misurazione dei video fotogramma per fotogramma attraverso accesso testuale.

Codice letto, non soltanto README:

- [Reanimated](https://github.com/software-mansion/react-native-reanimated),
  versione installata **3.16.7**, MIT Software Mansion: `src/animation/timing.ts`
  (`withTiming`, config/easing) e `src/interpolation.ts` (interpolazione limitata).
  Adattamento GAAS: un clock condiviso guida proporzioni, prospettiva, rotazione,
  annuncio, luce e riflesso; cleanup/skip/focus riusati dal lifecycle esistente.
- [Skia richiesto](https://github.com/Shopify/react-native-skia) reindirizza al
  repository wcandillon. Letti `packages/skia/src/animation/functions/interpolateVector.ts`
  (`interpolateVector`, `mixVector`), `packages/skia/package.json` e `LICENSE.md`
  al commit `d0e4075fba759bbbb5c8950cf05d70157b9d1315`; MIT,
  William Candillon/Shopify. Studiata interpolazione di geometria con un valore
  comune; nessun codice Skia vendorizzato o dipendenza installata.
- I peer del sorgente Skia consultato richiedono React ≥19, RN ≥0.79,
  Reanimated ≥4 e Worklets ≥0.7. GAAS ha React 18.3.1, RN 0.76.6 e Reanimated
  3.16.7. Non viene introdotto un aggiornamento architetturale per questo reveal:
  Reanimated ed Expo LinearGradient 14.0.2 già presenti coprono gli effetti.

Non si sostiene che ogni versione storica di Skia sia incompatibile; la verifica
riguarda la revisione consultata. Nessun MCP a pagamento usato.

## Verifiche e limite visivo

**164/164 test frontend passati**, inclusi cinque nuovi casi. TypeScript superato.
Le prove isolate controllano ordine delle fasi, rotazione evidente, singolo
sweep, assestamento entro il clock, movimento ridotto, gating del risultato,
separazione owner/session/revisione, Modal montabile, poster del titolo previsto
e fallback senza artwork sintetico. Restano passate le prove di lifecycle
precedenti: skip, focus, non ripetizione, risultati storici e azioni distinte.

**Il collaudo visivo effettivo non è completato.** Il precedente rifiuto del
controllo automatico di Computer Use era per limite d'uso, con indicazione di
riprovare alle 15:19. Non è stato aggirato usando altri browser o script.
Non sono stati generati nuovi screenshot o video del risultato finale.
I test del Modal sono rendering strutturale, non una prova visiva dell'app
autenticata. Nessuna certificazione iPhone o dei 60 FPS.

Build e controllo HTTP del bundle sono negli artefatti locali
`gaas-premium-match-20261126`. Una corrispondenza byte per byte prova quale
export è servito, non che l'animazione sia stata vista.

Entrambi gli export finali riusciti: desktop `frontend/build/premium-match-20261126`,
bundle `entry-c1042ef1c90186832f4ce426a9bf19df.js`; telefono
`frontend/build/premium-match-phone-20261126`, bundle
`entry-69ab20dbc89e572e9f7fd6424f924aa0.js`. Preview desktop aggiornata su
`http://localhost:8081/tabs/feed?category=movie`: indice e bundle coincidono
con l'export finale. Marcatori corretti, banner/identità fixture assenti.
Il bundle contiene la scena IT'S A MATCH. Questo è controllo del manufatto,
non osservazione della sua esecuzione. Nessun servizio backend riavviato.

Richiesta all'utente una sola prova raggruppata: ricaricare la scheda con il
READY reale già disponibile, osservare la scena e fermarsi senza nuovi swipe
o conferma di scelta. Esito ancora in attesa alla consegna tecnica.

## Mappa e stato

| Parte | Stato |
|---|---|
| Causa del riquadro / trigger precedente | Identificata nel codice |
| Trigger dal READY confermato e scena completa | Implementati |
| Regressioni e lifecycle | Verificati in isolamento |
| Animazione osservata nell'app reale | Ancora da verificare |
| iPhone fisico | Ancora da verificare |

Implementazione: `[██] 2/2` (collegamento + scena).
Collaudo visivo finale: `[░░] 0/2` (web reale + iPhone).
Questi contatori non rappresentano l'avanzamento globale della beta.

Unico prossimo intervento: osservare dall'inizio alla fine questa stessa build
con un READY reale già disponibile, senza nuovi swipe o scelta automatica.
Accettazione: oscuramento, annuncio, rotazione/morph del poster e sweep visibili;
azioni raggiungibili alla fine; ricarica e ritorno non ripetono la scena.
