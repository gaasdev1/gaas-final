# GAAS — Mascotte e Chat, 14 dicembre 2026

Intervento nel worktree `gaas-companion-2d`, a partire da `5903c59`. Il merge nella copia di lavoro da cui è stato creato il worktree è ancora in corso, con `MERGE_HEAD af6fbf9`. L’export web `entry-e3c256589ae0c65c4eeeea0ff10e9767.js` risponde da [PC](http://localhost:8081) e [iPhone sulla stessa Wi-Fi](https://192.168.1.46:8443). Entrambi gli indirizzi servono lo stesso bundle e lo stesso volto della mascotte. La verifica del database attraverso la preview ha restituito `ok=true`.

## Difetti riprodotti e correzioni

| Difetto osservato prima | Causa | Esito dopo |
|---|---|---|
| Scrivere «voto» apriva Anno e voto e mostrava «Nuovi messaggi» senza una risposta | L’apertura dipendeva dal testo della bozza. La crescita del layout veniva trattata come un nuovo messaggio. | Anno e voto si apre su richiesta. A parità di lettura, offset 243 px e nessuna segnalazione finché si scrive. |
| Due indicatori di attesa durante lo stesso invio | Stato di invio e segnale grafico comunicavano entrambi l’attesa. | Una sola indicazione. Preparazione locale, richiesta, aggiornamento card, errore ed esito incerto hanno stati distinti. |
| Il personaggio appariva piatto e la giuntura del braccio emergeva durante il saluto | Testa quasi frontale e rotazione dell’intero braccio sopra la sagoma del busto. | Mezzo busto in tre quarti, manica integrata e movimento circoscritto al polso. Il volto compatto deriva dalla stessa testa. |
| Una risposta arrivava mentre si leggevano messaggi precedenti | La prova prima della modifica aveva già conservato il punto di lettura. | Confermato lo stesso offset 265 px, con un accesso ai nuovi messaggi. All’invio la vista porta in primo piano la bolla locale. |

La chiave delle bolle ora segue l’operazione e il ruolo, dalla coda locale alla rilettura. Il calcolo delle righe e delle bolle si riusa durante la digitazione. Lo scorrimento dipende dall’arrivo di un messaggio e raggruppa gli aggiornamenti di layout. Le risposte obsolete vengono scartate se account, revisione o contesto sono cambiati. Dopo errore definitivo il testo è recuperabile nella bozza. Dopo timeout l’app conserva richiesta e testo e offre la verifica dell’esito.

## Mascotte e presenza

| Schermata | Presenza |
|---|---|
| Ingresso e benvenuto | Logo in primo piano. Mezzo busto a supporto dell’accoglienza. |
| Onboarding | Mezzo busto come guida. Preferenze facoltative e possibilità di saltare. |
| Chat vuota | Mezzo busto e una frase d’avvio. |
| Chat iniziata | «GAAS» testuale e volto di 34 px. Un solo segnale durante l’attesa. |
| Scopri | Volto statico nell’accesso Chat esistente. Prima card con aiuto nella pagina. Domanda di prontezza e stato senza candidati nel relativo contesto. |
| Vault e Profilo | Volto statico nel Vault realmente vuoto. Interruttore «Suggerimenti e mascotte» nelle impostazioni del Profilo, valido sul dispositivo. |

Il master trasparente [atlas-master-v2.png](./atlas-master-v2.png) è una nuova illustrazione a livelli da ImageGen. La scheda fornita è servita come riferimento per tre quarti, display nero con cornice avorio, cuffie lime, felpa grafite, materiali morbidi e illuminazione contenuta. Il Play GAAS proviene dal tracciato già in uso nell’app. I ritagli della scheda sono presenti soltanto nella prova comparativa. Nel collaudo il saluto ha mostrato più pose del polso, mentre background e Riduci movimento hanno prodotto una posa ferma. Asset principale indisponibile testato con fallback statico e invio riuscito nel fixture.

[Confronto a 136 px, da sinistra reference, prima e dopo](../../../frontend/build/chat-fluidita-evidence-20261214/confronto-reference.png) · [Saluto](../../../frontend/build/chat-fluidita-evidence-20261214/mascotte-v2-saluto.png) · [Chat vuota a 320 px](../../../frontend/build/chat-fluidita-evidence-20261214/chat-320-vuota.png) · [Chat iniziata a 390 px](../../../frontend/build/chat-fluidita-evidence-20261214/chat-390-risposta.png) · [Nuovo messaggio durante la lettura](../../../frontend/build/chat-fluidita-evidence-20261214/dopo-nuovo-messaggio.png) · [Esito incerto](../../../frontend/build/chat-fluidita-evidence-20261214/chat-390-uncertain.png)

## Misure

Chromium desktop, viewport 390 px, cronologia di 80 messaggi e risposta simulata. Sei campioni utili per metrica dopo il riscaldamento. Con questa numerosità il p95 corrisponde al massimo osservato.

| Misura | Prima mediana / p95 | Dopo mediana / p95 |
|---|---:|---:|
| Apertura Chat | 19,0 / 20,6 ms | 14,6 / 25,1 ms |
| Digitazione, primo frame osservato | 13,2 / 14,6 ms | 7,0 / 8,1 ms |
| Invio fino al layout della bolla locale | 48,6 / 51,5 ms | 45,6 / 49,1 ms |

La bolla locale è risultata sotto i 100 ms in tutti e sei i campioni. L’apertura ha una mediana inferiore e un massimo più alto. Il campione è troppo breve per stabilire l’andamento della coda di latenza. Le risposte simulate usano ritardi di 20 ms o 2,5 s. Questi tempi sono distinti dal rendering e non misurano il modello, la rete, il disco o il caricamento reale del Feed.

| Risorsa | Prima | Dopo |
|---|---:|---:|
| JavaScript web, gzip calcolato sul file | 807.809 B | 809.002 B |
| PNG della mascotte nell’export | 172.471 B | 192.552 B |

Il volto usato nella Chat pesa 20,4 kB, il fallback statico 21,2 kB. Gli elementi del busto si montano per l’accoglienza. Il totale dei PNG misura il contenuto dell’export, non il trasferimento o il tempo di decodifica di un ingresso reale.

## Verifiche e file

- **Preview autenticata desktop**. Ho ripreso una ricerca esistente, aperto Scopri e poi la Chat. Verificati cronologia, composizione e volto compatto caricato dall’export finale. Nessun nuovo messaggio inviato al servizio reale.
- **Browser con fixture isolata**. Chat vuota, breve e lunga. A 320 px con testo ingrandito, composer raggiungibile anche riducendo l’altezza a 410 px; Invio manda il messaggio, Maiusc+Invio va a capo. A 390 px provati risposte lente, chiusura e riapertura, timeout, errore, recupero e asset mancante. Doppio tap con una richiesta e una bolla, presente una volta anche dopo ricarica. Layout osservato e screenshot acquisiti. La riduzione dell’altezza simula lo spazio disponibile con tastiera, non la tastiera di Safari.
- **Regressioni**. 78 test mirati passati, compresi cambio account, esiti incerti e risposte tardive. TypeScript, export web e controllo spaziatura Git riusciti. Safari iPhone fisico, latenza del modello reale e nuova esportazione iOS non verificati in questo intervento.
- **File**. `ChatCompanion.tsx` e `assets/companion/*-v2.png` contengono la nuova resa. `companion-guidance.ts`, `companion-expression.ts` e `use-chat-companion.ts` gestiscono visibilità e pose. `DiscoveryChat.tsx`, `ChatWaiting.tsx`, `useChatScroll.ts`, `chat-presentation.ts` e `discovery.ts` gestiscono il flusso della conversazione. `onboarding.tsx`, `DiscoverChrome.tsx`, `feed.tsx`, `favorites.tsx` e `profile.tsx` collegano la guida alle schermate. I trasporti simulati restano nei test.


## Rifinitura della guida e della cronologia

La preview serve ora l’export `entry-c9db5e761b773ea42832c6bb6fd0935f.js` sia su PC sia via Wi-Fi. Nella sessione reale su desktop ho verificato il robot all’ingresso, poi la Chat senza titolo «GAAS» e senza risposte preimpostate. I due vecchi invii falliti sono assenti dalla conversazione e restano entrambi leggibili sotto «Invii da recuperare». Il backend conserva i messaggi precedenti alla ricerca corrente. Quando fornisce il marcatore di avvio, la Chat li raccoglie sotto «Conversazioni precedenti».

Il robot accompagna l’avvio della serata, spiega che cosa scrivere durante l’onboarding e come usare le preferenze facoltative. Nel Vault vuoto indica l’azione utile alla sezione attiva. Le modifiche sono in `DiscoveryChat.tsx`, `chat-presentation.ts`, `TonightEntry.tsx`, `onboarding.tsx` e `favorites.tsx`. I test simulati confermano il recupero del testo dopo ricarica, la cronologia espandibile e la guida a 320/390 px. TypeScript, export web e 79 test mirati superati. Onboarding e Vault sono stati osservati in fixture. La prova desktop autenticata si è limitata a ingresso e Chat. Safari su iPhone fisico resta da provare.

[Ingresso](../../../frontend/build/compagno-guida-evidence-20261214/ingresso-320.png) · [Chat](../../../frontend/build/compagno-guida-evidence-20261214/chat-ricerca-corrente.png) · [Onboarding](../../../frontend/build/compagno-guida-evidence-20261214/onboarding-390.png) · [Vault](../../../frontend/build/compagno-guida-evidence-20261214/vault-390.png)
