# GAAS — Chat immediata, focus e ritorno alle card

Stato: implementazione e collaudi isolati completati; prova autenticata finale
in attesa del login dell'utente. Nessun commit, push, deploy, migrazione o nuova
dipendenza. Le modifiche locali preesistenti sono conservate sul ramo
`codex/gaas-motion-consolidation-2026-11-26`, base Git
`e1687f6cf6cdc0ff27923bbce17da766f9e40b20`.

## Mappa del lavoro

| Area | Fatto e come | Verifica | Ancora aperto |
|---|---|---|---|
| Invio immediato | Bolla e svuotamento composer prima di storage/HTTP; testo opaco al primo layout; micro movimento 150 ms | Hook reale con storage differito; componente reale nel browser con trasporto sintetico | Latenza su iPhone fisico |
| Identità e recupero | ID operazione congelato, un'unica lista locale/server, richiesta salvata per account; nessun reinvio automatico | Doppio tocco, timeout, ripristino, cambio account, errore storage, chiusura attesa | Ricarica autenticata sul dispositivo |
| Focus | `auto/title/independent`, riferimento catalogo verificato, domanda con due scelte e richiesta originale conservata | Entrambi i rami provati in PostgreSQL isolato; messaggio diverso invalida il chiarimento | Due percorsi nel browser autenticato |
| Nuova ricerca | Intento temporaneo pulito, senza storico o riferimento implicito nel prompt del modello; gusti permanenti conservati | Ricerca esplicita, zero candidati senza rilassamento, preferenze invariate | Controllo qualitativo Gemini reale |
| Risposte tardive | Fence persistente ABANDONED, anche prima del claim; se vince il commit si rilegge lo stato corrente | Cancellazione durante modello, prima del POST, commit vincente, altro proprietario | Prova con secondo account reale non disponibile |
| Conversazione → card | Navigazione solo con esito strutturato, revisione/account/vista correnti e senza nuova bozza; vecchie card rimosse durante aggiornamento | Test di presentazione e hook; sequenza visiva con risposta simulata | Sequenza nella schermata Feed autenticata |
| Composer e attesa | Input resta editabile, altezza 48–112 px, reset su vuoto, tre punti solo durante attesa, riduzione movimento, scroll vicino al fondo | Screenshot desktop e viewport 390×664; una riga misurata 48 px | Tastiera, safe area e testo ingrandito su iPhone fisico |
| App reale e build | Export desktop/telefono separati; API locale e proxy HTTPS; creazione schema disabilitata | `/health/db` ok; pagina reale arriva ad Accedi | Login e poche chiamate reali autorizzate |

Avanzamento di questo sprint: **[████░░] 4/6 gruppi di verifica chiusi**:
invio/recupero, focus/fence, regressione, build. Restano collaudo autenticato
e dispositivo fisico. Questo conteggio non è una percentuale dell'app verso
il lancio beta: manca una checklist di rilascio completa e verificata.

## Comportamento e protezioni

- La Promise risolta dal server non è una prova di applicazione: il ritorno
  automatico richiede `feed_updated`, operazione `update_intent` o `more`,
  revisione corrente e vista ancora pertinente. Il replay non provoca navigazione.
- Una nuova bozza scritta mentre arriva la risposta viene conservata. Anche la
  chiusura esplicita di un'attesa conserva il testo recuperabile.
- Un errore storage prima dell'HTTP viene dichiarato non inviato. Dopo possibile
  elaborazione viene dichiarato incerto; nessun reinvio automatico.
- Un cambio focus chiede al backend di chiudere l'operazione con lo stesso
  payload/ID. Non basta ignorare la risposta nel client. Un esito non confermato
  impedisce il cambio di focus; un commit già concluso viene riletto, non annullato.
- Le due scelte del chiarimento non acquistano altre chiamate AI. La ricerca
  collegata usa caratteristiche reali del titolo e il catalogo eleggibile,
  senza limitarsi ai candidati dello snapshot precedente.
- Il parser deterministico aggiunto riconosce solo una grammatica completa di
  genere/durata. Negazioni, correzioni o vincoli ulteriori restano al modello.
  La domanda deterministica sul focus copre l'esempio “Qualcosa di più leggero”;
  non è una certificazione di ogni possibile ambiguità del linguaggio naturale.
- Non cambiano ranking, soglie Match, semantica decisioni o dati permanenti.

## Verifiche e misure

Regressione finale backend: **186/186**, 87,144 s, PostgreSQL Docker isolato
`gaas-sprint2-test`, esclusivamente loopback porta 55432/database di test.
Nessun reset sul progetto Supabase. Comprende proprietà, esclusione concorrente,
scadenza/crash, provider 503, timeout/cancellazione, risposte tardive, cambio
intento, consenso/rifiuto, replay e protezione delle preferenze più recenti.

Frontend: **185/185**; TypeScript `npx tsc --noEmit` superato. Nove test mirati
eseguono l'hook effettivo con storage/trasporto controllati. Le risposte sintetiche
e il trasporto browser restano sotto `frontend/tests`; non entrano negli export
Expo dell'applicazione. `git diff --check` superato.

| Misura | Prima | Dopo | Ambito e limite |
|---|---|---|---|
| Invio → bolla | Il codice precedente mostrava soltanto la conversazione restituita, quindi attendeva il backend; nessun campione precedente del dispositivo | 30,8 ms informazione; 20,4 ms ricerca | Browser desktop, componente/hook reali, risposta sintetica ritardata di 2500 ms; evento `onLayout`, non misura fotometrica del paint |
| Risposta informativa | Nessun confronto live equivalente disponibile | 2526,3 ms | Comprende il ritardo sintetico; nessuna nuova card dichiarata |
| Risposta ricerca | Nessun confronto live equivalente disponibile | 2506,3 ms risposta, 2507,2 ms stato/Feed pronto | Trasporto sintetico, non Gemini né caricamento di locandine reali |
| Profilo con modello sospeso, un'unica connessione DB | HTTP 500 dopo 2017,8 ms nel percorso senza lease | HTTP 200 in 14,0 ms con lease | Esperimento isolato di contesa, non benchmark live di questa modifica |
| Feed con modello sospeso, un'unica connessione DB | Non misurato in questo campione | HTTP 200 in 42,1 ms | Esperimento isolato, preserva rilascio connessione durante il modello |

Preparazione backend, chiamata Gemini, applicazione/commit e prima nuova card
reale non hanno ancora nuovi campioni autenticati di questo sprint. I rispettivi
span/eventi sono disponibili; non vengono sostituiti da tempi sintetici.

Screenshot osservati: bolla immediata durante attesa, risposta informativa senza
chiusura, ricerca confermata con chiusura, timeout con nuova bozza conservata,
ripristino della richiesta incerta senza invio. Durante il collaudo è stato
corretto un aumento progressivo artificiale del composer web: il callback somma
ora zero padding al `contentSize` già misurato; una riga resta a 48 px.
La viewport stretta è una verifica desktop, non Safari/iPhone fisico.

Export finali realmente serviti, verificati byte per byte contro file su disco:

| Build | Bundle JS non compresso | SHA-256 |
|---|---|---|
| `chat-focus-web-20261127-final` | 3.825.631 byte | `6a696287aacfef6ae1af68d55504e8d5d2bd0ffb6bcfa008370807c21ced9c64` |
| `chat-focus-phone-20261127-final` | 3.825.616 byte | `00975a48ffe97f9c64fe6c9c6112925a7e110edf2bb127d4064c7b1b0d6c8e5c` |

Desktop: `http://localhost:8081`. Telefono sulla stessa Wi-Fi:
`https://192.168.1.223:8443`. HTTPS verificato con il certificato pubblico locale
e controllo hostname attivo; nessuna modifica alla fiducia di sistema o firewall.
Il certificato autofirmato richiede l'intervento diretto dell'utente su Safari.
`/health/db`: HTTP 200, `ok=true`, controllo in sola lettura. Marker `-final` e
ramo esplicito di focus indipendente presenti in entrambi i bundle finali.
Nessuna nuova misura comparabile di ingresso caldo attribuita a questa build.

Evidenze locali (nessun account o contenuto personale): cartella
`GAAS/gaas-chat-immediate-20261126`, log `backend-regression-20261127.log`,
`frontend-final-tests.log`, export e screenshot `chat-*.jpg`.
Le immagini precedenti alla correzione composer non certificano l'altezza finale;
per questa usare `chat-final-composer.jpg` e `chat-final-mobile.jpg`.

## Sorgenti consultati e compatibilità

Gifted Chat: sorgenti al commit
`a512f0f50104d05a3815c0432a1d5a687c414df6`, versione 3.6.0,
licenza MIT (FaridSafi, 2019), letti oltre al README:

- [Composer.tsx](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/Composer.tsx): svuotamento e input multilinea.
- [Send.tsx](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/Send.tsx): invio senza attendere l'animazione.
- [Models.ts](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/Models.ts): identità e stati distinti.
- [GiftedChat/index.tsx](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/GiftedChat/index.tsx), [Message/index.tsx](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/Message/index.tsx), [Bubble/index.tsx](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/Bubble/index.tsx): riconciliazione e presentazione.
- [TypingIndicator/index.tsx](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/src/TypingIndicator/index.tsx): punti animati e ciclo di vita.
- [package.json](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/package.json) e [LICENSE](https://github.com/FaridSafi/react-native-gifted-chat/blob/a512f0f50104d05a3815c0432a1d5a687c414df6/LICENSE).

Non installata o copiata come dipendenza: implementazione locale adattata ai
componenti esistenti. Gifted Chat corrente richiede safe-area >=5 e keyboard
controller; qui Expo 52, React 18.3.1, RN 0.76.6, safe-area 4.12,
Reanimated 3.16.1. L'integrazione diretta non è equivalente né necessaria.

Gemini: consultati [text generation](https://ai.google.dev/gemini-api/docs/text-generation),
[thinking](https://ai.google.dev/gemini-api/docs/thinking) e
[OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai).
Runtime caricato: provider Gemini, modello `gemini-3.5-flash-lite`, SDK OpenAI
1.59.6, percorso Chat Completions compatibile e ragionamento minimo esistenti.
Modello/configurazione non modificati. Streaming valutato ma non introdotto:
richiederebbe separare testo parziale da applicazione atomica e ricevuta
persistente. Nessuna azione o consenso viene dedotto da JSON incompleto.

## File coinvolti in questo passaggio

- Frontend: `services/discovery.ts`, `services/chat-presentation.ts`,
  `services/diagnostics.ts`, `components/DiscoveryChat.tsx`,
  `components/ChatWaiting.tsx`, `app/tabs/feed.tsx`.
- Backend: `discovery/contracts.py`, `discovery/chat_focus.py`,
  `discovery/chat_operations.py`, `discovery/ai.py`, `api/routes/discovery.py`.
- Test: `test_chat_focus.py`, `test_chat_operations.py`,
  `chat-immediate.test.cjs`, adattamento copia in `visual-layout.test.cjs`,
  `chat-browser-api.ts`, `chat-browser-harness.tsx`, `build-chat-browser.cjs`.
- Documentazione: proposta contratti, questo rapporto e `docs/STATUS.md`.

I nuovi campi sono opzionali e assenti dal digest legacy quando nulli; nessuna
riscrittura dello storico. Gli ID delle nuove voci sono server-side; i vecchi
messaggi senza ID usano un'identità di presentazione derivata dal contenuto e
dall'occorrenza, non un'identità server retroattivamente certificata.

Coordinamento Guido rimandato su indicazione “pensaci dopo”. La proposta è
documentata; nessun messaggio è stato inviato al collaboratore e nessuna revisione
di Guido è stata dichiarata completata.

## Prossimo passo minimo

Accesso diretto dell'utente all'account dedicato nella build locale finale.
Poi poche richieste reali: informazione senza mutazione, ricerca applicata e
rilettura dopo ricarica; controllare contemporaneamente Feed/Profilo e tempi
separati. Senza questo passaggio non dichiarare collaudata la nuova Chat reale.
La verifica fisica iPhone resta distinta e aperta.
