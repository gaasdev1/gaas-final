# GAAS — algoritmo effettivo e punti di frizione

Analisi del 27 novembre 2026. Nessuna modifica al codice operativo, ai pesi,
alle soglie, alla grafica o ai dati reali. Sono stati aggiunti soltanto test
diagnostici e documentazione. Le scritture delle fixture avvengono esclusivamente
nel PostgreSQL locale usa e getta, protetto da controlli su host/porta/database.

## Parte 1 — come funziona, in italiano semplice

### 1. Cosa sa GAAS dell'utente

GAAS tiene separati i gusti dichiarati, i generi esclusi, le piattaforme,
i giudizi su ciò che hai guardato e le decisioni della singola ricerca.
Un interesse non significa «l'ho visto e mi è piaciuto». Salvare nel Vault non
equivale a esprimere un giudizio; segnare un contenuto come guardato senza voto
non lo rende apprezzato. I giudizi correnti sui guardati sono invece usati per
ricavare preferenze di genere. Avatar, identità di gusto e traguardi descrivono
l'attività, ma non aggiungono punti al ranking. [S1, S2, S9, S14; prove T1]

L'apprendimento permanente attuale non è un contatore che cresce a ogni Like:
è ricalcolato dai giudizi correnti. Cambiare un apprezzato in non apprezzato
sostituisce il contributo precedente. Gli interessi e gli scarti servono alla
ricerca in corso, anche quando le relative righe restano conservate. [S2, S8]

### 2. Come sceglie le card

Prima vengono i vincoli: Film o Serie TV, contenuti già pubblicati e non adulti,
generi richiesti/esclusi, durata, lingua, periodo ed eventuale disponibilità
obbligatoria. I metadati devono permettere di verificare il vincolo richiesto.
Poi viene preparato un mazzo ordinato, che tiene conto di gusti, intento, qualità
del catalogo e diversità. Ogni quinta posizione introduce un titolo di
esplorazione scelto in modo deterministico dal seed della ricerca. [S3–S6]

L'ordine delle card **non coincide** con il ranking del Match. Il mazzo è uno
snapshot; il ranking finale riconsidera l'intero catalogo compatibile, anche
titoli che non hai ancora visto nel mazzo. Questo è voluto e coperto da test:
la scoperta non è limitata a riproporre i titoli su cui hai già espresso interesse.
[S3, S7, S10; T1 `test_unshown_catalog_candidate_can_be_the_first_real_ranked_result`]

### 3. Cosa impara dalle azioni

Gli interessi danno supporto ai generi, alle parole chiave, alle durate, alle
lingue e ai periodi presenti nei titoli scelti durante quella ricerca. Gli
scarti danno un segnale negativo più debole e tolgono quel titolo dalle proposte
della ricerca; non diventano automaticamente un divieto permanente del genere.
I giudizi sui guardati alimentano invece la memoria derivata. [S2, S7–S9]

Nel percorso attuale una card può avanzare dopo che la decisione è stata
conservata nella coda locale. Questo non è ancora un salvataggio server: le
conferme e le ricevute restano separate. Il Match usa le evidenze confermate dal
backend, non la somma delle card scorse sul telefono. [S16–S18]

### 4. Quando genera le proposte

Con la configurazione del servizio attivo occorrono almeno otto decisioni,
due interessi validi per i candidati attuali, due dimensioni e due aggiornamenti
stabili delle proposte. Il titolo in testa deve avere un punteggio positivo.
I gusti già noti aiutano a ordinare, ma non eliminano questi minimi. [C1, S7, S10]

Le dimensioni possono essere criteri espliciti, come una durata e un genere,
oppure caratteristiche inferite da almeno tre interessi. Per inferire una
caratteristica non basta che sia frequente: deve comparire in almeno il 60%
degli interessi ed essere almeno dieci punti percentuali più frequente che nel
catalogo compatibile con quella ricerca. [S7 `readiness`]

READY è una decisione del backend. L'app deve poi riceverla, verificarne sessione
e revisione e presentarla. L'animazione attuale dura tre secondi più 1,4 secondi
di pausa finale: non calcola la compatibilità. CHOSEN richiede una scelta
esplicita; non significa che il contenuto sia già stato guardato. [S10, S18, S19]

### 5. Perché può non arrivare al Match

Si può avere un buon ranking ma non superare la regola di readiness. Nel caso
lungo verificato ci sono davvero 54 decisioni, 21 interessi, stabilità 36 e
nessuna ricevuta mancante. Il blocco sono le dimensioni: la concentrazione più
alta di un genere è 11 su 21, cioè 52,4%, sotto il 60%. Questo **non dimostra**
che le raccomandazioni fossero cattive: dimostra che interessi vari non
soddisfacevano quella regola di concentrazione. [L1, sezione 8]

L'analisi ha inoltre riprodotto difetti distinti: la lingua può essere contata
due volte; un READY salvato può sopravvivere alla perdita di eleggibilità delle
proposte; la ricerca candidata della Chat non applica tutte le esclusioni del
Feed. Questi non vanno confusi con il limite della regola per gusti vari.
Sono documentati e **non corretti in questo passaggio**. [T2, F1–F3]

## Parte 2 — evidenze tecniche

### 1. Base, versione e metodo

- Repository: `C:\Users\aless\OneDrive\Documents\ChatGPT\GAAS\gaas-recovered`.
- Ramo: `codex/gaas-motion-consolidation-2026-11-26`.
- HEAD: `e1687f6cf6cdc0ff27923bbce17da766f9e40b20`. **HEAD non descrive da solo
  il codice analizzato:** il working tree contiene numerose modifiche locali,
  comprese le ultime correzioni di prestazioni e Match. Conservate integralmente.
- Nessun AGENTS.md applicabile trovato nel progetto o negli antenati già controllati.
- Versione numerica del ranking: `adaptive-v1` senza generi espliciti;
  `adaptive-v2-explicit-genres` con generi espliciti. La policy di readiness
  continua a chiamarsi `adaptive-v1`. [S7]
- Manifest SHA-256 dei sorgenti analizzati e Git status iniziale negli artefatti.
  Il confronto finale verifica che nessun sorgente operativo sia cambiato durante
  l'audit. Non eseguiti reset, script storici, installazioni, migrazioni o deploy.
- Verificati **74 sorgenti operativi invariati**, fingerprint aggregato
  `73889711a443c6224460df50931a00cda99f014861ec651dcfbc8f9eb07bbe94`.
- Letti i rapporti aggiornati su consolidamento, latenza, Chat, prestazioni e
  ultimo Match. Le loro affermazioni sono state confrontate con le chiamate reali.

**Rettifica del rapporto prestazioni:** il confronto «Feed con esclusioni»
7→3 query e 14,30→8,33 ms misurava `store.page`. La route attiva
`GET /discovery/feed` e il bootstrap usano invece `feed_page.page`.
Quel confronto resta una misura del helper, non una prova di accelerazione
del Feed realmente servito. Non cambia la validità dei confronti di salvataggio,
generazione candidati e trasferimento gzip, che seguivano i rispettivi percorsi.
Non sono stati inventati nuovi tempi Safari per sostituirlo. [S11, S12; F8]

### 2. Configurazione pertinente

| Parametro | Valore | Provenienza |
|---|---:|---|
| `MATCH_MINIMUM_DECISIONS` | 8 | Log di avvio del processo attivo |
| `MATCH_MINIMUM_INTERESTS` | 2 | Log di avvio del processo attivo |
| `MATCH_MINIMUM_DIMENSIONS` | 2 | Log di avvio del processo attivo |
| `MATCH_STABLE_UPDATES` | 2 | Log di avvio del processo attivo |
| `MATCH_COHERENCE` | 0,6 | Log di avvio del processo attivo |
| `DISCOVERY_CHAT_OPERATIONS_ENABLED` | true | Log di avvio del processo attivo |
| `DATABASE_CREATE_TABLES` | false | Log di avvio del processo attivo |
| `LLM_PROVIDER` / `GEMINI_MODEL` | Gemini / gemini-3.5-flash-lite | Log di avvio del processo attivo |
| `DISCOVERY_REGION` / `DISCOVERY_LANGUAGE` | IT / it-IT | Settings caricati dalla radice in processo di verifica |
| `DISCOVERY_AVAILABILITY_MAX_DAYS` | 14 | Stessa verifica Settings |
| `DISCOVERY_AI_TIMEOUT_SECONDS` / `DISCOVERY_AI_MAX_OUTPUT_TOKENS` | 25 / 800 | Stessa verifica Settings |
| Inferenza dimensioni: minimo interessi | 3 | Costante nel codice, non variabile configurabile |
| Margine sulla baseline | +0,1 | Costante nel codice |
| Limite lettura catalogo | 10.000 righe ordinate per ID | `catalog_query` |

Il PID in ascolto sulla porta 8000 corrisponde al launcher del rapporto Match;
il log appartiene al suo avvio. Il file `.env` precede quell'avvio. Settings legge
`.env` dalla directory di lavoro, dà precedenza alle variabili di processo ed è
memorizzato per processo. I cinque valori Match appena letti da Settings
coincidono con il log del servizio; non sono stati dedotti dai default.
I parametri secondari non esposti nel log sono distinti dalla prova diretta dei
parametri Match: non è stata introspezionata la memoria del processo. [C1]

Nel DB reale `ready=true`, `guided_ready=true`: il percorso moderno è attivo.
Il frontend usa `config.guided_ready` per il flusso con coda; `/swipes` usa
`schema_ready` per `save_decision`. Gli import di `should_trigger_match`, delle
vecchie soglie percentuali o del vecchio `top3_selection` non dimostrano che
quei rami decidano il Match moderno. [S3, S13, S16]

### 3. Flusso operativo

```mermaid
flowchart TD
  P[Preferenze dichiarate e giudizi correnti] --> I[Intento temporaneo validato]
  C[Catalogo locale e disponibilità] --> H[Filtri obbligatori]
  I --> H
  H --> D[Ordine deterministico del mazzo]
  D --> S[Snapshot candidate_ids / revisione]
  S --> F[Feed paginato e nuove esclusioni]
  F --> V[Una card visibile]
  V --> Q[Coda locale per account e ID richiesta]
  Q --> W[Transazione backend e ricevuta]
  W --> E[Evidenze della sessione confermate]
  H --> R[Ranking globale delle proposte]
  P --> R
  E --> R
  R --> X[Diversificazione delle prime tre]
  X --> G[Gate di readiness]
  G -->|Requisito mancante| A[Continua oppure domanda mirata]
  A --> I
  G -->|READY| M[Client: revisione e presentazione una volta]
  M --> B[Animazione e risultato]
  B --> K[Scelta esplicita CHOSEN]
```

La Chat interpreta una richiesta in un'operazione tipizzata. Non assegna i
punteggi del Match. Un'operazione informativa conserva la revisione del Feed;
un nuovo intento ne genera una nuova. Una proposta di preferenza permanente
richiede conferma e PUT dedicato. Il contesto «su questo titolo» può copiare
i suoi generi; una nuova ricerca indipendente usa una base temporanea pulita,
senza eliminare gusti permanenti e conversazione salvata. [S1, S11, S15]

La strada AI può richiedere una seconda chiamata dopo una lookup. Il client
modello ha timeout 25 secondi; il blocco preparazione/modello ha un limite
complessivo di 35 secondi nel route handler. Il coordinamento attivo rilascia
la connessione prima dell'attesa modello e ricontrolla versione e lease prima
di applicare il risultato. La bolla locale precede questa attesa; il JSON
parziale non applica filtri. [S11:204, S15, frontend/services/discovery.ts:121]

### 4. Mappa dati e funzioni

| Fase | Input → trasformazione → output | Persistenza | Responsabile |
|---|---|---|---|
| Profilo dichiarato | Impostazioni correnti; fallback storico → alias e conflitti → preferenze effettive | `user_preferences.discovery_settings`; fallback `genre_weights`, `preferred_types` | S1, S2, S3 |
| Memoria derivata | Giudizi correnti per titolo → media per genere → pesi da −4 a +3 | Nessuna tabella parallela: derivazione da `swipes` e relazioni catalogo | S2 |
| Intento | Chat/filtri + esclusioni permanenti → criteri validati → intento effettivo | `discovery_states.intent`, `version`, `feed_revision` | S3, S11, S15 |
| Candidati | Catalogo + vincoli + esclusioni owned → ordine del mazzo | `candidate_ids`, `seed`; `seen_ids` registra consegne | S3–S6 |
| Feed | Snapshot, offset, esclusioni correnti → card pubbliche | Aggiorna `seen_ids` anche per card consegnate ma non ancora visualizzate | S12 |
| Decisione | Account verificato, contenuto, tipo, versione, ID richiesta → validazioni e upsert | `swipes`; `discovery_session_decisions`; `decision_receipts` | S8, S13 |
| Ricalcolo | Catalogo compatibile + evidenze + preferenze → punteggi e diversificazione | Prime tre in `discovery_sessions.final_ids`; spiegazioni e readiness nel JSON serializzato di `result_kind` | S7, S10 |
| Presentazione | Risposta/ricevuta della sessione corrente → controllo revisione → risultato | Registro locale di completamento per account/sessione/revisione | S16–S19 |
| Scelta | ID esplicito, proprietà, eleggibilità attuale → conferma | `status=CHOSEN`, `chosen_content_id`; non crea un giudizio | S10, S13 |
| Aspetto del profilo | Giudizi apprezzati correnti e attività → identità/traguardi | Identità calcolate; registro animazioni locale | S14 |

Il catalogo usa `content`, `genres`, `tags`, `content_genres`, `content_tags`,
`movie_details`, `series_details`, `providers`, `content_providers`.
Profili/Auth, preferenze, `watchlist` e ricevute sono assi distinti.
`discovery_chat_operations` conserva coordinamento ed esito della Chat, non
una nuova memoria dei gusti. [S2, S6, S9, S15]

Le identità di gusto richiedono almeno cinque titoli distinti attualmente
apprezzati per un genere e almeno il 40% dei positivi con metadati di genere;
ne vengono mostrate al massimo tre. I traguardi leggono una scelta confermata,
cinque salvati o cinque giudizi correnti, secondo il traguardo. Possono cambiare
con i dati correnti; il registro locale governa soltanto la celebrazione.
Nessuno di questi elementi aggiunge un peso alla formula. [S14]

#### Precedenze e conflitti

1. Adulto, pubblicazione, categoria, esclusioni di contenuti e consumo non sono
   pesi morbidi: un punteggio alto non li supera. [S4, S9]
2. `blocked_genres` viene aggiunto agli `exclude_genres` dell'intento effettivo.
   Una Chat esplicita che lo contraddice propone un'eccezione temporanea;
   solo una conferma pertinente consente `override_blocked_genres`. Il modello
   non può concedersela da solo. Nuova ricerca/direzione o modifica dei blocchi
   elimina le deroghe non più pertinenti. [S3:178, S11:80 e 204]
3. `avoid_genres` è una preferenza negativa morbida. Cercare esplicitamente quel
   genere è consentito; il gusto permanente non viene riscritto. In `usual`
   restano le penalità pertinenti, in `explore` non viene applicata la memoria
   morbida del profilo. [S2, S7]
4. I generi richiesti sono un OR fra concetti compatibili, non l'obbligo di
   possederli tutti o di averli come genere principale. Una corrispondenza con
   Dramma può quindi includere un film anche animato. [S4, S7]
5. Il mood è una corrispondenza euristica con generi: ad esempio `emotivo`
   orienta verso drama/romance. Non è un'emozione misurata e non è un hard filter.
   Da solo non conta come dimensione esplicita di readiness. [S4, S7]
6. Le piattaforme preferite sono copiate nell'intento iniziale/reset, ma con
   `platform_required=false` non filtrano e non danno un bonus numerico.
   Solo `platform_required=true` richiede offerte verificate. [S1, S3, S4]
7. `personalization=explore` disattiva i contributi morbidi dichiarati/derivati;
   non disattiva blocchi, consumo o vincoli temporanei. [S3, S7]

Conflitti nuovi fra generi inclusi ed esclusi vengono rifiutati; gli alias sono
normalizzati rispetto al vocabolario. Le preferenze storiche in conflitto
rimangono memorizzate: il calcolo elimina il favorito in conflitto e il profilo
espone il conflitto da risolvere, senza mutare silenziosamente i dati. [S2, S3; T1]

### 5. Catalogo, esclusioni e ordine del mazzo

`catalog_query` legge Film/Serie TV dal Postgres locale. Il massimo è 10.000
righe, non una ricerca esterna in tempo reale. Al momento dell'audit sono state
lette **1.527 righe su 1.527**: 1.012 Film e 515 Serie TV. Non c'è quindi un
taglio nascosto dovuto al limite in questa fotografia. [S6, L1]

La preparazione del mazzo elimina contenuti decisi positivamente in precedenza,
salvati e consumati; i vecchi scarti sono rilasciabili in una nuova ricerca.
Richiede titolo e artwork. Il Feed rilegge le esclusioni dopo lo snapshot:
lo scarto della sessione attiva resta escluso anche oltre 24 ore. I contenuti
segnati consumati con ricevuta neutra sono esclusi dal Feed. [S3, S9, S12]

Nel ranking finale le esclusioni non sono identiche al mazzo: si parte da tutto
il catalogo compatibile; si tolgono consumati e scarti della sessione. Un
salvato non guardato o un vecchio interesse può quindi concorrere alle proposte
anche se non viene ripresentato come card. Non riceve per questo un bonus Vault.
Una scelta precedente non equivale automaticamente a consumo. [S10:45, S9]

**Metadati mancanti:** adulto non noto o data di uscita non nota non passano;
durata/lingua/genere/anno mancanti escludono il titolo quando quel vincolo è
richiesto. Senza il vincolo, la mancanza può semplicemente non fornire evidenza.
Offerte non verificate non dimostrano indisponibilità: con vincolo obbligatorio
non sono sufficienti. L'offerta deve corrispondere a regione, piattaforma,
modalità e intervallo temporale fino a 14 giorni, mai nel futuro. [S4, S6]

Nel catalogo reale: zero artwork, date o lingue mancanti; **7 titoli senza generi
e 22 senza durata**. I tre controlli aggregati eseguiti non trovano gruppi doppi
per alias canonico TV + fonte/ID, titolo/anno/tipo o identificativo cinema
non vuoto. Non è una dimostrazione universale dell'assenza di duplicati semantici.
[L1, L2]

#### Restringimento verificabile

Esempio **ipotetico, non salvato**, per un utente senza storico: Film drama,
massimo 120 minuti, dal 1990, lingua italiana. Disponibilità obbligatoria spenta.
Conteggi ottenuti nello stesso snapshot READ ONLY, non con una nuova ricerca utente.

| Passaggio | Rimangono |
|---|---:|
| Catalogo Film/Serie TV | 1.527 |
| Categoria Film | 1.012 |
| Titolo e artwork presenti | 1.012 |
| Adulto=false | 1.012 |
| Data nota e titolo già pubblicato | 1.012 |
| Esclusioni di ID: nessuna nell'esempio | 1.012 |
| Genere Dramma | 509 |
| Generi esclusi: nessuno nell'esempio | 509 |
| Durata verificata 1–120 minuti | 387 |
| Anno dal 1990 | 235 |
| Lingua `it` | 8 |
| Disponibilità obbligatoria: spenta | 8 |
| Esclusioni utente ipotetico: nessuna | 8 |

Le verifiche avvengono sia nella query, quando possibile, sia in `hard_match`.
La tabella separa le condizioni per renderle leggibili; non introduce un nuovo
ordine di esecuzione del programma. [S4, S6, L1 `funnel`]

#### Formula del mazzo, distinta dal Match

Per ogni titolo: `base = compatibility_score + mood + giudizi derivati +
popolarità richiesta − esposizione precedente`. [S3:102, S4:60, S5:205]

| Segnale | Formula effettiva nel mazzo |
|---|---|
| Compatibilità di base | `clamp(0,4 I + 0,25 T + 0,15 V + 0,10 Q + 0,10 D − P, 0, 100)` |
| Intento `I` | Intersezione testuale fra segnali del titolo e target genere/mood; rapporto sul numero di target, limitato a 100; senza target vale 50 |
| Gusto `T` | Media di `clamp(50+5*w)` sui segnali unici; `w=0,7` favorito, `−0,8` evitato, zero altrimenti; neutro 50 se non ci sono pesi |
| `V` e `D` in questo chiamante | Non vengono passati vettore Vault o segnali già usati: i fallback effettivi sono **0,5** e 85, quindi contributi costanti 0,075 e 8,5 |
| Qualità `Q` | Rating normalizzato, 70%, e popolarità limitata a 100, 30%; senza rating fallback `45+0,25*popolarità`, limitato |
| `P` in questo chiamante | Nessun avoid nel sotto-intento di compatibilità, mainstream=mixed, consumed=false: non è il punto che applica i blocchi hard |
| Mood aggiunto | +12 se c'è intersezione con i generi euristici del mood |
| Giudizi derivati | Somma dei pesi correnti sui generi canonici del titolo, salvo modalità explore |
| Popolarità richiesta | Less known: `−min(30,pop/8)`; popular: `+min(15,pop/10)` |
| Già consegnato | −30 se l'ID appartiene a `seen_ids` |
| Diversità sequenziale | Fra i migliori 30: −18 per ripetizioni del primo genere negli ultimi tre; −30 per prefisso prima dei due punti negli ultimi quattro titoli |
| Quinta posizione | Hash minimo fra tutti i rimanenti; ignora quelle penalità e il punteggio per la scelta di esplorazione |

Il risultato non è una probabilità e, dopo i bonus esterni a compatibility_score,
non è necessariamente limitato a 100. Le categorie preferite selezionano la
categoria iniziale, ma il campo `preferred_types` passato al calcolo non fornisce
un ulteriore bonus in quella funzione. [S3, S5]

Il fallback del vettore vuoto è proprio 0,5 nel codice, non il valore 50 che si
potrebbe presumere dalla scala del caso non vuoto. È stato eseguito e registrato
in `fallback-scale.json`. Nel chiamante del mazzo, che non passa il Vault,
è una costante: non è evidenza di somiglianza personalizzata al Vault.

Il seed viene generato una volta e rende ripetibile l'ordine. Reset/altre proposte
possono generarne uno nuovo. Non c'è un sort casuale ad ogni richiesta. La
preordinazione usa punteggio decrescente e hash crescente; la scelta ordinaria
del blocco usa `(punteggio−penalità, hash)` massimo, quindi hash decrescente in
quel pareggio. La quinta posizione usa hash crescente. [S4:60]

`candidate_ids` fissa l'ordine; la paginazione usa la posizione originaria e
rivalida le card. Il frontend conserva quell'ordine nel percorso moderno,
deduplica per ID e toglie le card della coda locale. Non applica il vecchio
riordino di intento del ramo legacy quando Discovery è pronto. [S12, S16]

### 6. Formula del ranking finale

Notatione: `G` = generi canonici del titolo; `R` = generi richiesti; `F=G∩R` se
esiste una richiesta esplicita, altrimenti `F=G`. Per una dimensione `d` e un
valore `v`, `p_d(v)` e `n_d(v)` sono le frequenze nei titoli interessanti/scartati
eleggibili. `N+` e `N−` sono i numeri di quei titoli, non il numero degli attributi.
I contributi sono arrotondati a quattro decimali e sommati. [S7:18–78]

| Segnale | Origine | Formula/peso | Normalizzazione | Segno e condizione |
|---|---|---|---|---|
| Genere esplicito | Intento | `4 * |F| / max(1,|G|)` | Concentrazione dei generi, non probabilità di apprezzamento | Positivo; solo con `R` non vuoto |
| Generi dichiarati | Preferenze effettive | `4*|F∩favoriti| − 5*|G∩evitati|` | Set canonici/alias | Positivo e negativo; escluso in explore |
| Giudizi correnti | `swipes.watched_*` | Somma dei pesi medi dei generi | +3 apprezzato, −4 non apprezzato, media per genere su titoli distinti | Con genere esplicito ignora positivi estranei, conserva negativi; escluso in explore |
| Generi di sessione | Interessi/scarti correnti | `4 * Σ(p/N+ − 0,18*n/N−)` | Denominatori almeno 1; positivi limitati a `F` se genere esplicito | Negativi su tutti i generi, nessun divieto implicito |
| Parole chiave | Tag dei titoli decisi | `6 * Σ(p/N+ − 0,18*n/N−)` | Tag casefold, set per titolo; nessuna normalizzazione per numero di tag del candidato | Positivo/negativo |
| Durata | Catalogo e decisioni | `1,5 * Σ(p/N+ − 0,18*n/N−)` | Bucket `floor(minuti/30)`; episodio per TV | Positivo/negativo |
| Lingua | Catalogo e decisioni | Stessa formula, peso 1,5 | Codice lingua esatto | Positivo/negativo |
| Periodo | Catalogo e decisioni | Stessa formula, peso 1 | Bucket `floor(anno/10)` | Positivo/negativo |
| Interesse diretto | Decisione di sessione sullo stesso ID | +1,5 | Una sola decisione corrente per contenuto | Solo interested/superlike |
| Mood | Intento temporaneo | `2 * |G ∩ generi_del_mood|` | Mappa euristica dichiarata | Positivo, anche in explore |
| Popolarità | Catalogo | `u=min(1,log(1+max(0,pop))/10)`; `−2u`, `3u`, oppure `u` | Limitata dal coefficiente, non rapporto fra utenti | Less known / popular / any |
| Diversità | Proposte precedenti della terna | `−0,8*conteggio_primo_genere −1,2*conteggio_prefisso_titolo` | Finestra fra i migliori 30 rimanenti | Penalità applicata solo ai tre scelti |

Non ci sono embedding o una nuova libreria ML nel percorso ricostruito. Non
viene usata una probabilità calibrata né un segnale sociale di altri utenti.
Il «supporto positivo» di readiness non richiede che ogni proposta abbia un Like
diretto: richiede punteggio positivo del leader e almeno due interessi eleggibili
nella sessione. [S7, S10]

**Pareggi:** prima della diversificazione `(-score, SHA256(seed:ID))`, hash
crescente. La diversificazione usa il massimo del punteggio corretto; a parità
mantiene la precedenza della lista precedente. Il primo genere è quello ordinato
dal catalogo, non una certificazione del genere principale. Il prefisso prima
dei due punti non riconosce universalmente tutte le saghe. [S6, S7:119]

#### Esempio numerico riproducibile

Fixture `precise_explicit_criteria`, nessun utente reale: drama, massimo 100 minuti,
italiano, dal 1990. Due interessi e sei scarti; stesso seed. Nei titoli A e B:
Drama, journey, 90 minuti, it, 2000. U ha Drama+Romance, journey+quiet, 100 minuti,
it, 1995; è eleggibile ma non selezionato. Nessun gusto dichiarato o derivato,
nessun mood, popolarità zero. [T2:45, `scenarios.json`]

Ogni valore condiviso dai due interessi e dai sei scarti ha contributo relativo
`2/2 − 0,18*(6/6) = 0,82`. I pesi producono 3,28 per genere, 4,92 per keyword,
1,23 per durata/lingua e 0,82 per periodo.

| Contributo | A, principale `TEST ONLY 0` | B, alternativa `TEST ONLY 1` | U, non selezionato `TEST ONLY extraB` |
|---|---:|---:|---:|
| Genere richiesto | 4 | 4 | 2 |
| Dichiarato / giudizi | 0 | 0 | 0 |
| Generi sessione | 3,28 | 3,28 | 3,28 |
| Keyword sessione | 4,92 | 4,92 | 4,92 |
| Durata sessione | 1,23 | 1,23 | 1,23 |
| Lingua sessione | 1,23 | 1,23 | 1,23 |
| Periodo sessione | 0,82 | 0,82 | 0 |
| Interesse diretto | 1,5 | 1,5 | 0 |
| Mood / popolarità | 0 | 0 | 0 |
| Totale prima | **16,98** | **16,98** | **12,66** |
| Diversità applicata | 0 | −0,8 | Non applicata: non entra nella terna |
| Totale registrato | **16,98** | **16,18** | **12,66**, ancora score di base |

Ordine prima: `0 16,98 → 1 16,98 → extraA 15,48 → 8 15,48 → extraB 12,66`.
Terna dopo: `0 16,98 → 1 16,18 → extraA 13,88`.
La funzione restituisce poi i rimanenti con gli score originali: non significa
che il non selezionato `8`, ancora a 15,48, abbia superato il terzo al momento
della scelta; non è una seconda graduatoria globale di score già penalizzati.
[S7:119, T2 `test_all_scenarios_follow_current_gates_and_contribution_sums`]

**Motivazioni:** il backend salva contributi e ragioni positive principali,
insieme ai vincoli soddisfatti e alla diversità. Nel client `matchExplanation`
preferisce fatti sintetici: genere richiesto, durata e interesse diretto, quando
presenti; solo senza quei fatti usa le ragioni backend come fallback. Sono
affermazioni coerenti, ma non una spiegazione completa del perché A superi U.
Il generico testo delle card «preferenze ed esplorazione» non prova una
personalizzazione morbida in modalità explore. [S7, S12, S20; F9]

### 7. Effetto e persistenza delle azioni

| Azione | Dato scritto | Ricerca / memoria permanente | Cache e rilettura |
|---|---|---|---|
| Interesse | `swipes=interested`, versione; decisione sessione e ricevuta con ID richiesta | Supporto positivo di sessione, +1,5 diretto; non diventa giudizio guardato | Coda elimina solo su conferma coerente; sessione aggiornata dalla ricevuta; GET swipes/sessione |
| Scarto | `not_now` con stessi assi/versioni | Esclude il titolo nella ricerca e dà evidenza negativa debole; non vieta il genere | Nuova revisione libera lo scarto della vecchia ricerca; la corrente non dipende dalle sole 24 ore |
| Salva | Upsert `watchlist` | Nessun giudizio né peso derivato; escluso dal mazzo, può concorrere a proposte finali non consumate | Mutazione invalida summary/Vault/Per te; GET favorites |
| Guardato neutro | Ricevuta `consumption`; aggiorna watchlist solo se esiste | Esclusione da consumo, senza voto né salvataggio automatico; ricalcola sessioni aperte | Ricarica stato/sessione; latest receipt determina lo stato |
| Apprezzato / non apprezzato | `watched_liked` / `watched_disliked` sullo stesso swipe | Consumato; contributo derivato +3/−4 mediato per genere; ricalcolo candidati/revisione | Cache derivata invalidata e stato rigenerato; profile/taste rilegge il corrente |
| Modifica giudizio | Sostituisce il tipo, incrementa versione se cambia | Il vecchio contributo non resta in una somma di eventi | expected_version protegge aggiornamenti concorrenti; replay identico non aggiunge gusto |
| Rimozione giudizio | Nessun comando ordinario trovato per tornare a «senza giudizio» | È possibile cambiare positivo↔negativo; annullare consumo con giudizio è rifiutato | Eliminare un salvataggio non elimina il voto; limite dell'esperienza, non funzione inventata |
| LONG_VIEW / DETAIL_VIEW / CLICK_PLATFORM | Il percorso corrente restituisce conteggi senza scrivere un voto o un evento persistente | Nessun apprendimento e nessun contributo di readiness | Il moderno swipe non invia LONG_VIEW prima del voto; vecchi helper non sono prova di uso |
| Scelta finale | CHOSEN e chosen_content_id | Non inserisce Like, consumo o giudizio. Esiste anche la scelta manuale anticipata nel backend | Rilettura owned; la scena automatica richiede READY, non CHOSEN |
| Cambio intento | version++, feed_revision++ se ricomputa; nuovi candidate_ids | Nuova sessione; eredita solo evidenze compatibili se è un raffinamento con stesso seed | Scope/revisione respingono risposte vecchie; nuove card dopo Feed coerente |
| Reset / altre proposte | Nuovo seed e revisione; conserva memoria permanente e conversazione | Reset non eredita la sessione precedente; «altre» può saltare gli ID già consegnati | Non cancella ricevute, gusti o scelte storiche |

Fonti: S2, S3, S8–S13, S16–S18. Prove d'integrazione in T1: sostituzione giudizio,
consumo neutro, assi indipendenti, rollback, retry concorrenti, raffinamento e reset.

`swipes` descrive il corrente per coppia utente/contenuto; le ricevute descrivono
le richieste storiche. La sessione conserva il proprio interesse anche se un
successivo giudizio lo sostituisce nello swipe globale, ma il contenuto consumato
viene tolto dalle evidenze usate dal ranking. La media derivata deduplica
contenuto/genere: cinque giudizi positivi sullo stesso genere producono peso 3,
non 15; due positivi e un negativo producono `(3+3−4)/3`, non un accumulo di Like.
[S2:13, S8, S10:171]
I pesi derivati dei generi sono trasversali a Film e Serie TV: la categoria
separa i candidati, non quella memoria di genere. [S2 DERIVED_SQL]

`request_id` riusato con altro payload è rifiutato. Il retry della stessa richiesta
rilegge la ricevuta e non ripete gli effetti; lo stato della sessione può essere
riattualizzato nella risposta di rilettura senza ricomputare la stabilità.
Un 404 della ricevuta non dimostra assenza di commit. La coda non reinvia
automaticamente gli uncertain; il retry esplicito conserva ID e payload.
Questo non certifica ogni possibile fault di rete o l'isolamento di due account
reali sul dispositivo. [S8, S13, S17; T1]

### 8. Readiness, in dettaglio

| Condizione | Dati e formula | Valore / perché può mancare |
|---|---|---|
| Decisioni informative | `len(distinct)` sulle decisioni della sessione dopo rimozione consumati | ≥8. Distinct è per ID; **non scarta dal conteggio gli ID assenti dal catalogo eleggibile**, anche se non ne usa le feature |
| Interessi validi | interested/superlike con ID presente in `all_cards` | ≥2. Guardati/scarti non sono interessi; metadati/filtri possono togliere un precedente interesse |
| Dimensioni esplicite | Generi, durata massima, lista lingue, obbligo piattaforma, un limite d'anno | Almeno 2 in totale; categoria e mood non bastano; due estremi d'anno contano una volta |
| Dimensioni inferite | Da almeno 3 positivi, per ogni valore `v`: `n(v)/N+ ≥ 0,6` **e** `n(v)/N+ ≥ baseline(v)/Ncatalogo + 0,1` | Almeno un valore deve passare entrambi i confronti in quella dimensione; un attributo universale del catalogo non è discriminante |
| Supporto del risultato | `ranked` non vuoto, score del primo >0 e interessi validi ≥2 | Non richiede Like diretto sul leader né su ogni alternativa; non c'è una soglia 70/85/92 del vecchio engine |
| Stabilità | Stesso primo e almeno `min(2,numero nuovi top)` ID in comune con i precedenti; digest evidenze distinto | ≥2. Cambiando leader si riparte da 1; la rilettura senza nuove evidenze non incrementa |

Tutte le condizioni sono congiunte. La stabilità guarda la terna **dopo**
la diversificazione. Il digest comprende coppie ID/tipo di decisione; il
policy_signature comprende versione della policy e parametri Policy. Non
esiste un requisito indipendente «almeno tre risultati»: due proposte possono
essere READY. Con la configurazione attuale un solo titolo non fornisce i due
interessi eleggibili necessari. [S7:80, S10:155; T2]

**Baseline:** `all_cards` è il catalogo globale già filtrato per categoria,
vincoli effettivi, adulti/pubblicazione e artwork. Non coincide con il mazzo
né con il catalogo senza filtri. Comprende ancora i titoli consumati/scartati
idonei ai vincoli; essi sono eliminati dalle decisioni o dalla lista finale in
un passaggio diverso. Il denominatore di coerenza è **tutti i positivi validi**,
anche quelli senza metadati per quella dimensione. [S10:45, S7:27 e 80]

Una dimensione esplicita vale un elemento dell'insieme senza il test del 60%
o della baseline, anche se il limite è tanto ampio da non togliere candidati.
L'inferita richiede invece quei test. Inoltre il codice usa `languages` per la
lingua esplicita e `language` per quella inferita: possono contare come due
dimensioni, difetto riprodotto F1. Non è corretto descrivere l'insieme attuale
come sempre composto da dimensioni semanticamente distinte. [T2]

**Ricalcoli:** decisione confermata con sessione, finish esplicito e aggiornamenti
di consumo rilevanti; creazione di una sessione raffinata con evidenze ereditate.
GET sessione/public non esegue readiness. Una nuova direzione non eredita le
evidenze; un raffinamento conserva solo contenuti compatibili e parte con nuovi
metadati di stabilità. Nessuna rilettura viene aggiunta come decisione fittizia.
[S8–S10]

**Obsolescenza:** la revisione protegge il cambio ricerca; public rivalida i
singoli final_items con i vincoli attuali e consumo. Non rivalida tutti i gate
di READY. Si può quindi avere status/readiness READY e un insieme residuo che
non soddisfa più il minimo di supporto: F2. Il client controlla revisione,
stato, flag ready e almeno una card; non ricalcola le condizioni statistiche.
[S10:73, S18, T2]

**Domanda:** appare quando il backend ha almeno otto decisioni ma mancano
interessi o dimensioni; con zero candidati suggerisce di ampliare. Non appare
come dimensione acquisita e non invia risposte automatiche. In caso di solo
problema di stabilità non c'è una domanda dedicata. La priorità attuale per le
dimensioni mancanti è durata → genere → lingua → periodo → piattaforma.
La domanda arriva quindi dopo il minimo di decisioni, non appena la mancanza
diventa plausibile. [S7, S16:670]

#### READY backend, client, scena e scelta

`guidedView` scarta revisioni diverse e preferisce updated_at più recente della
stessa sessione. `resultAvailable` richiede la revisione corrente, READY/CHOSEN,
flag non falso e final_items non vuoti. `canPresentMatch` richiede in più READY,
nessuna scelta e risultato non esplorativo. Lo storage registra il completamento
della scena per account/sessione/revisione, non una conferma di decisione.
La scena non altera ranking e non produce CHOSEN. Scegliere è un'operazione
separata con controllo proprietà/eleggibilità; il client blocca la scelta se
la sessione ha decisioni pendenti. [S10, S17–S19]

### 9. Caso lungo: nuova verifica dei 54 / 21

Trovata una sola sessione Film con la revisione e i conteggi del caso documentato.
Ora è SUPERSEDED: non è stata riaperta o modificata. Nel nuovo snapshot READ ONLY:
54 righe/54 contenuti distinti, 21 interessi, 33 scarti, nessun contenuto deciso
tolto dal consumo; 915 titoli compatibili. Stesse cifre principali presenti nel
precedente artefatto di confronto. [L1]

| Dimensione | Metadati presenti fra i positivi | Massimo conteggio / denominatore | Massima concentrazione | Baseline dello stesso valore / 915 | Passa entrambi? |
|---|---:|---:|---:|---:|---|
| Generi | 21 | 11 / 21 | 52,38% | 371 / 915 = 40,55% | No: manca il 60% |
| Keyword | 14 | 2 / 21 | 9,52% | 14 / 915 = 1,53% | No |
| Lingua | 21 | 6 / 21 | 28,57% | 172 / 915 = 18,80% | No |
| Durata | 21 | 8 / 21 | 38,10% | 471 / 915 = 51,48% | No |
| Periodo | 21 | 5 / 21 | 23,81% | 167 / 915 = 18,25% | No |

Per i generi 52,38% supera 40,55%+10 punti, ma non il 60%: il secondo test non
è la causa determinante di quel mancato riconoscimento. Con 21 interessi
servono almeno 13 titoli per raggiungere il 60%; undici non bastano.
Per ogni dimensione è stato controllato anche se un valore diverso dal più
frequente potesse superare entrambi i test: nessuno li supera. [L1]

Dimensioni esplicite: nessuna. Inferite: nessuna. Il gate di almeno tre interessi
è già superato, come il minimo di due. Stabilità salvata e ricalcolata: 36.
Score del leader nel ricalcolo corrente: 31,6613, quindi il supporto del leader
non è il blocco. **Mancano due dimensioni**, non decisioni, interessi o stabilità.

Ricevute: 36 proprie + 18 ereditate da un raffinamento compatibile, zero mancanti.
Non sono diciotto scritture perse. Il calcolo attuale conferma l'esito e le
distribuzioni documentate; non ricostruisce magicamente ogni vecchio payload o
timestamp del telefono. La revisione 63 è un caso diverso: gli artefatti già
distinguono READY storico e ricalcolo successivo, non vanno fusi. [L1, rapporto latenza]

**Classificazione:** comportamento conforme alla regola di concentrazione;
nessuna prova qui di guasto nel suo calcolo. Il limite di prodotto è che gusti
vari possono produrre un ranking utile e stabile senza riconoscere dimensioni.
La comunicazione è tardiva: chiedere altri swipe generici può non aggiungere
l'informazione che manca. I bug F1/F2 sono separati e non spiegano questo caso.

Una risposta reale su durata e una seconda su genere, lingua o periodo avrebbero
potuto fornire due dimensioni esplicite. Non è una promessa di READY immediato:
il restringimento può togliere evidenze/candidati e la nuova sessione deve
ritrovare stabilità. Una sola dimensione esplicita non garantisce di passare
da zero a due. Non sono state attribuite risposte all'utente né simulati altri
Like per sbloccare il caso. La fixture dei limiti espliciti molto ampi mostra
anche l'asimmetria della regola: può contare dimensioni senza restringere il pool;
non è proposta come espediente per aggirare il gate. [S7, S10, T2]

### 10. Scenari isolati verificati

Ogni riga usa fixture sintetiche; «stabilità 2» deriva da due insiemi di evidenze
distinti, non da due letture identiche. Score indicato dopo diversificazione.
Le fixture non sono nel runtime dell'app. [T2 `scenarios.json`]

| Scenario | Evidenze / candidati | Score in testa | Gate mancanti / esito |
|---|---|---:|---|
| Utente nuovo | 0 decisioni, 12 eleggibili | 0 | Mancano decisioni, interessi, dimensioni, stabilità/supporto; non READY |
| Storico consistente | Favorito Drama + derivato +3, nessuna decisione attuale | 7 | Lo storico ordina ma non sostituisce i minimi; non READY |
| Gusti concentrati | 8 decisioni, 3 interessi; 12 eleggibili | 12,98 | 5 dimensioni inferite, stabilità 2; READY |
| Gusti vari | 8 interessi, 8 eleggibili | 3,9375 | 0 dimensioni, stabilità 2; non READY |
| Soli scarti | 8 scarti, 12 eleggibili | 0 | Nessun interesse/supporto/dimensione; non READY |
| Interessi sufficienti, dimensioni no | 8 decisioni, 2 interessi | 12,98 | Inferenza non avviata sotto 3, esplicite assenti; non READY |
| Criteri precisi | 8 decisioni, 2 interessi, 11 eleggibili | 16,98 | 4 dimensioni esplicite, stabilità 2; READY |
| Vincoli incompatibili | Drama incluso ed escluso | Nessuno | Zero pool nel puro calcolo; il percorso validato rifiuta prima con 422 conflicting_genres |
| Due proposte residue | 8 decisioni, 2 interessi, 6 scarti | 16,98 | Due proposte, non tre: READY consentito |
| Zero candidati | Durata massima 5 minuti, nessun titolo compatibile | Nessuno | Nessun supporto; non READY, proposta di ampliare |
| Metadati incompleti | 5 titoli, quattro privi di un campo richiesto | 4 | Uno eleggibile, nessuna evidenza; non READY |
| Cambio direzione | Nuovo intento Comedy/en, 0 decisioni della nuova sessione | 4 | Stato nuovo, nessuna stabilità ereditata; non READY |
| Cambio giudizio | Stesso genere da peso +3 a −4 | Leader passa da Drama 3 a Comedy 0 | Contributo sostituito, non sommato; niente READY da solo |
| Retry/doppio invio/rilettura | Stesso digest o stesso request_id | Invariato | Conteggi/stabilità e scritture non duplicati; confermato anche dai test DB T1 |
| Proposta mai apprezzata | Due interessi con tag a e b; titolo mai mostrato con a+b | 14 | Titolo nuovo primo; con due sole decisioni non READY |
| ID divenuti non eleggibili | 8 decisioni storiche, solo 3 ID eleggibili e 2 interessi | 19,5 | Il conteggio resta 8; READY possibile: discrepanza di definizione F4 |
| Una lingua contata due volte | it/en esplicite, interessi concentrati su it | Vedi JSON, somma verificata | Dimensioni `language`,`languages`: READY, bug F1 |
| Vincoli espliciti non discriminanti | Gusti vari, max360/min1900, stesso pool di 8 | Vedi JSON | duration+year valgono due dimensioni e READY, pur senza ridurre il pool: limite della regola |

La regressione verifica anche raffinement/reset effettivi, proprietà, rollback,
consumo neutro, sostituzione dei giudizi, retry concorrenti e risposte Chat tardive.
I nuovi test sono di **caratterizzazione**: alcuni passano proprio perché
riproducono un difetto noto, non perché quel comportamento sia accettabile.

### 11. Finding ordinati per priorità

**F1 — P1, bug riprodotto: lingua conteggiata due volte.**
Impatto: READY può soddisfare «due dimensioni» con un solo asse semantico.
Evidenza: `languages=['it','en']`, preferenza inferita per it, altri attributi
universali; dimensioni osservate `language` e `languages`, READY dopo otto
decisioni. Atteso: una sola identità per l'asse lingua, come avviene per generi
e durata. Fonte S7:80; T2 `test_explicit_and_inferred_language_are_counted_as_two_different_dimension_keys`.
Intervento minimo futuro: chiave canonica unica e test dei metadati precedenti;
va definita l'invalidazione/versione della policy già salvata. Nessun bisogno
dimostrato di cambiare le soglie di prodotto.

**F2 — P1, bug riprodotto: READY può essere obsoleto dopo deriva del catalogo.**
Impatto: una proposta residua può continuare a essere presentata come READY
anche con un solo interesse eleggibile. Riproduzione: creare READY valido,
rendere non eleggibili due dei tre finalisti nel DB sintetico, rileggere public.
Osservato: READY/ready=true, una card; ricalcolo puro sugli stessi dati:
ready=false. Atteso: stato presentato coerente con eleggibilità/supporto attuale.
Fonti S10:73 e S18; T2 `test_observed_ready_can_outlive_its_support_after_catalog_eligibility_changes`.
Intervento minimo futuro: rivalidazione esplicita dello stato presentabile senza
far aumentare stabilità per ogni GET e senza riscrivere ricevute storiche.
Serve definire come comunicare il risultato divenuto obsoleto; non una nuova
formula di raccomandazione.

**F3 — P2, incoerenza riprodotta fra ricerca Chat e Feed.**
Impatto: un guardato neutro può tornare fra i candidate facts della Chat pur
essendo escluso dal Feed. Riproduzione: consumo con ricevuta senza swipe/Vault;
`search.candidates` lo restituisce, `feed_page.read_snapshot` lo esclude.
La lookup usa watchlist/swipes e una regola scarti a 24 ore, non l'intero
`consumed_sql` e lo scope attivo usati dal Feed. Il ranking finale continua a
escludere il consumato: non è dimostrato che diventi un nuovo Match.
Fonti S9, S12, S15:40; T2 `test_chat_candidate_lookup_can_return_neutral_consumption_that_feed_excludes`.
Intervento minimo futuro: stesso predicato owned per i candidati proponibili,
tenendo separati i riferimenti puramente informativi a titoli già visti.

**F4 — P2, discrepanza di definizione/rischio verificato: «informative» include ID non eleggibili.**
Impatto: otto nel gate non implica otto feedback su titoli ancora compatibili.
Il dizionario distinct è costruito prima di ignorare i titoli assenti da by_id;
quegli ID entrano anche nel digest. Riprodotto READY con due interessi eleggibili
e altre sei decisioni fuori dall'insieme attuale. Fonte S7:27/80; T2:102.
Il comportamento atteso richiede una scelta: decisioni valide al momento della
scrittura oppure ancora informative oggi? Non è corretto cambiare il conteggio
senza prima definire questo contratto di prodotto.

**F5 — P2, limite della regola: varietà e metadati mancanti possono impedire convergenza.**
Il caso 54/21 e la fixture gusti vari hanno score/stabilità utili ma zero
dimensioni. Al contrario criteri espliciti molto ampi contano senza il test di
discriminazione richiesto alle inferenze. Fonte S7, L1, T2.
Atteso da decidere: quanto conta «capire una concentrazione» rispetto a trovare
proposte utili per un gusto ampio? Intervento minimo da valutare: domanda mirata
prima del minimo quando la mancanza è evidente, poi valutazione della regola su
casi etichettati. Non abbassare automaticamente soglie o attribuire risposte.

**F6 — P2, bug di normalizzazione riprodotto sul contratto lingua.**
`DiscoveryIntent(languages=['IT'])` è accettato ma `hard_match` lo confronta con
`it` come stringa diversa. Atteso: forma canonica o rifiuto chiaro. Il frontend
ordinario usa codici minuscoli: non è una riproduzione di un errore iPhone
osservato. Fonti S1, S4; T2:97. Intervento minimo futuro nel validatore, non nel ranking.

**F7 — P2/P3, frizioni fra consegna, profilo e stato osservato.**
`seen_ids` registra tutto il batch consegnato: test su 20 card produce 20 seen,
non una prova che siano state viste. Refresh con skip_seen può quindi saltare
anche contenuti precaricati. Inoltre profile_summary chiama «expired» uno
scarto più vecchio di 24 ore che il Feed continua correttamente a escludere
nella ricerca attiva. Fonti S2:50, S3, S12; T2:148/154.
Atteso: nomi/testi coerenti con consegna e scope reale; separare esposizione
effettiva solo se il prodotto ne ha bisogno. Nessun bisogno dimostrato di
cancellare la coda o lo storico.

**F8 — P2, errore di attribuzione nella verifica prestazioni precedente.**
Il helper misurato non è la route in uso. Atteso: benchmark delle chiamate
effettive. Fonti S11:58/106, S12 contro S3:142; benchmark_performance e
performance_reference. Il rapporto precedente è annotato; non sono state
rifatte o estese ottimizzazioni in questa analisi.

**F9 — P3, limiti di spiegazione e diversificazione.**
Le ragioni UI sono fatti corretti ma spesso non espongono i contributi che
decidono il confronto; il primo genere alfabetico e il prefisso prima dei due
punti sono euristiche deboli per varietà/franchise. Più tag correlati possono
sommare più contributi: il peso keyword non è normalizzato per lunghezza del
titolo-metadato. La popolarità finale è limitata a −2/+3 e non è da sola prova
del predominio dei titoli noti; senza altri segnali risolve comunque molti
pareggi. Fonti S6, S7, S20 e esempio numerico. Intervento futuro solo dopo casi
comparabili: spiegazione espandibile dei contributi; eventuale diversità più
semantica richiede una decisione di prodotto, non nomi di film bannati a mano.

**F10 — P3/non verificabile fisicamente: frizioni restanti e accessi.**
Non c'è rimozione ordinaria di un giudizio; si può solo cambiarne il segno.
La coda può nascondere temporaneamente un contenuto ancora pendente anche
dopo cambio ricerca, per evitare un nuovo invio sullo stesso titolo. Tempi
fisici, capacità sostenibile della coda e due account reali non sono stati
collaudati qui. Autorizzazione deriva dal token Supabase verificato e query
owned; la connessione privilegiata bypassa RLS e non dimostra da sola
isolamento end-to-end. Fonti S8, S9, S13, S17; prove DB isolate T1.

### 12. Prove, riproducibilità e riferimenti

**L1:** `GAAS/gaas-algorithm-audit-20261127/live-readonly-evidence.json` e
`collect_readonly.py`: un solo snapshot REPEATABLE READ READ ONLY per funnel,
metadati e nuova verifica del caso lungo; rollback finale. Nessuna chiamata AI.
**L2:** `catalog-duplicates.json`: tre controlli aggregati in sola lettura.
**C1:** `process-provenance.json`, Settings nel JSON L1 e log di avvio
`GAAS/gaas-match-refinement-20261127/backend-runtime.log`; nessun valore segreto.
**T1:** regressione esistente: test_adaptive, test_guided, test_profile_learning,
test_core_experience, test_global_discovery, test_chat_operations e test frontend.
**T2:** `backend/tests/test_algorithm_audit.py`, dieci test di caratterizzazione
fra calcolo puro e PostgreSQL isolato; `scenarios.json` contiene tutte le
evidenze, gli score prima/dopo e i contributi dei 19 scenari.

Per rigenerare il solo calcolo sintetico, dalla radice con `PYTHONPATH=backend;backend/tests`:

```text
.venv-audit/Scripts/python.exe backend/tests/test_algorithm_audit.py --output ../gaas-algorithm-audit-20261127/scenarios.json
```

Le prove DB richiedono `GAAS_TEST_POSTGRES=1` e la fixture discovery_database,
che vincola host/porta/database locali. Nel comando della suite si sovrascrivono
solo per quel processo URL locale, modalità auto e TLS del DB isolato; non
si modificano `.env` o il backend attivo. Una prima invocazione della regressione
aveva ereditato la modalità session insieme all'URL locale e ha fallito gli
import: errore della preparazione del test, conservato in un log distinto e
rieseguito con configurazione isolata coerente. I primi due casi nuovi hanno
richiesto invalidazione della cache vocab della fixture, dopo inserimento dei
generi sintetici; nessuna correzione di produzione è stata applicata.

Risultato finale: **203/203 test backend** in 117,534 secondi, inclusi i dieci
test di caratterizzazione; **201/201 frontend** in 4,375 secondi. Zero test
saltati nelle suite finali. Log e verifica di integrità dei sorgenti sono
registrati negli artefatti di questa analisi. Non occorre una nuova build per
un audit che non cambia frontend/backend operativo. Le prove browser precedenti
non vengono attribuite a una nuova osservazione: l'interfaccia autenticata e
l'iPhone non sono stati usati in questo passaggio.

#### Indice sorgenti

Percorsi relativi alla radice identificata; i numeri sono righe della versione
congelata dal manifest, non del solo commit HEAD.

| Rif. | Sorgente e punto preciso |
|---|---|
| S1 | `backend/app/discovery/contracts.py:10` DiscoveryIntent; `:38` DurablePreferences; `:76` ChatOperation |
| S2 | `backend/app/discovery/signals.py:13` DERIVED_SQL; `:22` effective_declared; `:31` declared_weights; `:50` profile_summary |
| S3 | `backend/app/discovery/store.py:32` preferences; `:42` validate_terms; `:67` state; `:89` decision_status; `:102` candidate_order; `:123` update; `:178` effective_intent |
| S4 | `backend/app/discovery/ranking.py:23` hard_match; `:60` order_candidates |
| S5 | `backend/app/recommendation/engine.py:89` overlap_score; `:98` taste_match; `:126` quality_score; `:205` compatibility_score |
| S6 | `backend/app/discovery/catalog.py:22` catalog_query; `:62` current_offers; `:71` ranking_cards; `:90` catalog_cards; `:129` vocabulary |
| S7 | `backend/app/discovery/adaptive.py:18` features; `:27` evidence; `:36` rank; `:80` readiness; `:119` diverse_final |
| S8 | `backend/app/discovery/decisions.py:11` save_decision; controlli, upsert, invalidazione e commit |
| S9 | `backend/app/discovery/consumption.py:8` consumed_sql; `:15` mark |
| S10 | `backend/app/discovery/guided.py:33` is_refinement; `:45` ranked_candidates; `:73` public; `:90` current_public; `:107` start; `:155` select_final; `:171` attach; `:183` finish |
| S11 | `backend/app/api/routes/discovery.py:58` bootstrap; `:80` intent; `:98` reset; `:106` feed; `:117` save_preferences; `:204` _chat_impl |
| S12 | `backend/app/discovery/feed_page.py:12` read_snapshot; `:43` page |
| S13 | `backend/app/api/routes/swipes.py:28` receipt; `:44` decisions; `:96` swipe; `backend/app/api/routes/favorites.py:21` add_favorite, `:47` mark_watched; `backend/app/api/routes/interactions.py:26`; `backend/app/api/routes/sessions.py:22` e `:44`; `backend/app/api/deps.py:19` current_user |
| S14 | `backend/app/discovery/personality.py:13` identities; `frontend/services/profile-progress.ts:3` profileProgress; `frontend/components/ProfileActivity.tsx:14` |
| S15 | `backend/app/discovery/chat_focus.py:7` explicit_search; `:18` plan; `backend/app/discovery/search.py:40` candidates; `:83` execute_lookup; `backend/app/discovery/chat_operations.py:31` claim, `:51` before_model, `:62` before_apply; `backend/app/discovery/ai.py:81` converse |
| S16 | `frontend/app/tabs/feed.tsx:235` percorso guided; `:351` pool; `:361` rankedPool; `:599` swipe; `:670` readinessQuestion; `frontend/services/discovery.ts:51` first e `:55` reload |
| S17 | `frontend/services/decision-queue.ts:26` enqueue e `:48` pump; `frontend/services/user-data.ts:7` noteUserMutation; `frontend/app/_layout.tsx:25` invalidazioni |
| S18 | `frontend/services/guided-state.ts:2` guidedView; `:10` resultAvailable; `frontend/services/guided.ts:8` useGuided; `frontend/services/match-presentation.ts:14` canPresentMatch |
| S19 | `frontend/components/MatchCinema.tsx:17` useMatchCinema; `frontend/services/cinematic-motion.ts:3` clock/durata/pausa; `frontend/components/useMatchPoster.ts` e `frontend/services/match-poster.ts` preparazione limitata |
| S20 | `frontend/services/match-explanation.ts:6` matchExplanation; `frontend/app/tabs/feed.tsx:387` costruzione delle ragioni delle proposte |

### 13. Al massimo tre interventi successivi

1. **Bug:** unificare la dimensione lingua, con compatibilità dei metadati e
   versione della policy. Accettazione: nessun READY ottenuto contando due volte
   lo stesso asse; nessun incremento di stabilità da rilettura.
2. **Bug/coerenza:** rivalidare il risultato presentabile e allineare consumo/
   esclusioni dei candidate lookup alla pipeline corrente. Accettazione: un
   catalogo mutato non conserva una promessa READY non supportata; il guardato
   neutro non torna fra candidati proponibili; ricevute e storico restano immutati.
3. **Decisione di prodotto, poi eventuale modifica:** definire il percorso per
   gusti vari e il significato di dimensione informativa, inclusi criteri espliciti
   non discriminanti e momento della domanda. Valutare casi con risultati utili
   e casi incoerenti prima di cambiare la regola; non fissare un numero universale
   di swipe o abbassare automaticamente il 60%.

Nessuno di questi interventi è stato applicato durante l'analisi.
