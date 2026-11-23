> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — dati utente e semantica della beta

Aggiornamento: **19 novembre 2026**, esperienza centrale. Questa matrice descrive il codice corrente; il rapporto operativo distingue prove isolate, letture reali e collaudo UI non completato.

Base dei file: `<WORKSPACE>`.

## Fonti, raccolta, proprietà e persistenza

P = persistito; D = derivato; T = temporaneo per funzione, anche se salvato per continuità; C = tecnico. Owner server: identità Supabase verificata dalle dipendenze, corrispondente a `profiles.id`. Un `user_id` arbitrario del client non sceglie il proprietario. Connessione backend privilegiata: questi controlli non certificano da soli RLS o isolamento completo fra account reali.

| Informazione | Raccolta e API | Archivio / classe | Lettura e controllo utente |
|---|---|---|---|
| Onboarding | POST `/onboarding`, GET status/profile | `profiles.onboarding_completed` P; pesi iniziali in `user_preferences` P | Stato nel Profilo; nessun reset della cronologia introdotto |
| Categorie | Onboarding, editor e consenso PUT `/discovery/preferences` | `discovery_settings.categories` P; fallback `preferred_types` storico | Profilo; editor. Solo Film/TV attivi, categorie storiche non eliminate |
| Generi favoriti | Editor / proposta permanente confermata | `discovery_settings.favorite_genres` P | Fonte condivisa `signals.py`; nessuna copia nel legacy |
| Generi evitati | Editor / consenso | `discovery_settings.avoid_genres` P | Segnale morbido, distinto da divieto. Non mostrato come passione |
| Divieti | Editor / consenso | `discovery_settings.blocked_genres` P | Filtro obbligatorio; deroga solo esplicita e temporanea |
| Piattaforme | Editor / consenso | `discovery_settings.platform_ids` P | Profilo; preparano ricerche e vincoli quando richiesti |
| Preferenze storiche | Vecchio onboarding | `genre_weights`, `preferred_types` P | Fallback ai generi conosciuti se manca Discovery; mood/marker legacy non inventano generi |
| Interesse della ricerca | Cuore/destra; POST `/swipes`, `interested` | `swipes` P come stato compatibile; `discovery_session_decisions` P per ricerca; ricevuta immutabile P/C | Influenza la ricerca, non il gusto duraturo. Giudizi successivi non cancellano la riga della ricerca precedente |
| Non per questa ricerca | Scarta/sinistra; POST `/swipes`, `not_now` | Stesse strutture P, scope della sessione | Esclusione nella ricerca corrente; non divieto di genere. La prima nuova ricerca esplicita libera lo scarto |
| Consumo senza giudizio | “Già visto, senza esprimere un giudizio”; POST `/swipes/consumption`, bool + request UUID | `decision_receipts`, kind `consumption`, risposta bool P; stato corrente D dall'ultima ricevuta | Riletto nel Profilo come visto senza giudizio; escluso dalle proposte. Non aggiunge Like o Vault |
| Non ancora visto | Stato iniziale; API consumo `false` per correggere un consumo neutrale | Ultima ricevuta P/D; assenza di indicazione non è un giudizio | Non è uno scarto. Non cancella un giudizio già espresso: richiesta contraddittoria rifiutata |
| Già visto e apprezzato / non apprezzato | Editor Profilo, card e Guardati; POST `/swipes`, `watched_liked/disliked` | Giudizio corrente `swipes` P; media per genere D | Sostituzione modificabile. Nessun salvataggio automatico nel Vault |
| Segnalibro ordinario | Salva; POST `/favorites/{id}` | `watchlist` P, coppia owner/contenuto unica | **Senza quota giornaliera**, nessuna decisione o voto. Riletto in Vault |
| Super storico / compatibile | Kind `superlike` nell'API precedente | Decisione, ricevuta e watchlist P | Conservato; non confuso con il nuovo segnalibro. Quota dedicata, non applicata ai normali salvataggi |
| Stato del Vault | GET `/favorites`; PUT `/{id}/watched` | `watchlist.watched/watched_at` P; sincronizzato con consumo/giudizio | Da guardare / Guardati. Guardato non implica apprezzato; nessuna rimozione automatica |
| LONG_VIEW e aperture | POST `/interaction` | Osservazioni non persistite come gusto/decisione | Non voti, non consumo; il Feed corrente non emette automaticamente LONG_VIEW |
| Intento e filtri | Chat; API intento/reset | `discovery_states.intent` T/P; version/revision C/P | Separato dal Profilo; vincoli espliciti rispettati |
| Mood / durata / lingua / anno | Campi dell'intento | Stesso JSON T/P | Mood euristico sui generi, non tratto personale; durata/lingua/anno reali del catalogo |
| Conversazione e proposte | POST chat; consenso separato | `discovery_states.conversation` P; bozza locale per owner T/P locale | Proposta abbandonata non accettata da editor estraneo. Reset conserva messaggi e scelte |
| Card consegnate / visualizzate | Feed e montaggio `ContentCard` | `candidate_ids/seen_ids` C/P; eventi mount/immagine C/T | Consegnato non equivale a visto. Nessun apprendimento implicito da questi contatori |
| Sessione, soglia e scelta | Sessioni, conferme, scelta esplicita | `discovery_sessions`, `discovery_session_decisions` P; metadata versionati in `result_kind` testuale; `final_ids` P | Stato Esplora/Affinando/Pronte. Scelta distinta da Like e consumo; storia conservata |
| Auth e coda | Login/refresh; azioni locali | `gaas_session`; `gaas_decisions_v1:<owner>` P locale/C | Scope owner/revisione; ricevuta prima del retry incerto; limite tecnico 24 pendenti, nessun tetto di 10 decisioni |

Le ricevute `consumption` usano la struttura già disponibile, con kind testuale privo di vincolo enumerativo verificato sul database reale. Non è stata creata una tabella parallela o applicata una migrazione. Il giudizio corrente resta una sola riga per coppia; la storia delle richieste resta immutabile. Un giudizio non viene sostituito da un interesse successivo: tale richiesta viene rifiutata, mentre il segnalibro resta indipendente.

## Azione → profilo → ranking

| Azione / dato | Profilo e gusto duraturo | Ricerca e proposte |
|---|---|---|
| Favorito / evitato | Dichiarati effettivi; conflitti alias visibili senza alterare il dato salvato | Orientamento morbido. Nell'adattivo contributo +4/−5 per genere; il mazzo iniziale conserva il motore preesistente |
| Divieto | Sezione distinta | Esclusione obbligatoria, salvo deroga confermata nello stesso ambito |
| Giudizio positivo / negativo | Media dei giudizi **correnti**, +3/−4 per genere canonico, una volta per contenuto/genere | Stessa fonte derivata usata dal ranking. Un cambio sostituisce, non somma delta |
| Interesse / Super | Interessi distinti dai giudizi; nessun nuovo gusto permanente | Profilo della sessione: generi, keyword, durata, lingua, periodo. Titolo interessato resta candidabile al risultato anche se escluso dal mazzo |
| Scarto | Nessuna avversione permanente | Peso debole, pari a 0,18 del segnale negativo normalizzato; esclusione del titolo solo nella ricerca pertinente |
| Già visto senza giudizio | Contatore e voce distinti; gusto invariato | Esclude contenuto. Può essere valutato in seguito dal Profilo senza salvarlo per forza |
| Segnalibro | Conta nel Vault; nessun voto | Non produce apprendimento né consuma Super. Conserva separatamente lo stato di visione |
| Scelta / trailer / link | Nessuna visione inventata | Scelta esplicita salvata; apertura non giudizio, non consumo |
| Intento esplicito | Ricerca attuale, non tratto permanente | Hard filter su metadati; `explore` ignora dichiarati/giudizi, conservando i vincoli e i segnali della ricerca |
| Consegna e mount | Solo diagnostica/novità | Non contano per soglia, gusto o decisioni confermate |

Gli indizi sessione sono conteggiati su contenuti distinti. Per ogni dimensione il contributo è normalizzato sul numero di interessi/scarti pertinenti, con pesi iniziali: generi 4, keyword 6, durata 1,5, lingua 1,5, periodo 1. Interesse diretto +1,5; popolarità limitata; mood esplicito tramite euristica dichiarata. Le alternative ricevono una piccola penalità di ripetizione di genere principale/franchise; il contributo è registrato, non inventato nella spiegazione.

Il ranking finale esamina il catalogo compatibile, non solo i Like né solo la pagina consegnata. Esclude consumati, legacy dalla semantica non certificata, scarti pertinenti e violazioni obbligatorie. Le spiegazioni provengono dagli stessi contributi e vincoli, senza percentuali di gradimento. Una scelta manuale viene indicata come tale.

## Soglia, continuità e reset

Policy `adaptive-v1`, ipotesi iniziali configurabili: minimo 8 decisioni distinte, almeno 2 interessi idonei, 2 dimensioni pertinenti, candidati disponibili con sostegno positivo, stabilità su 2 aggiornamenti con evidenza diversa. Coerenza dei positivi ≥0,6 e concentrazione almeno 0,1 superiore alla prevalenza del catalogo compatibile; non basta una lingua universalmente presente. I vincoli espliciti possono fornire dimensioni. Minimo e numero di Like da soli non sbloccano il match.

Stabilità: stesso primo candidato e almeno 2 dei primi 3 condivisi; con meno candidati si usa il numero realmente disponibile. Replay, aperture e ricevute duplicate non aumentano quantità o stabilità. Configurazione cambiata invalida la precedente firma di stabilità. Le decisioni possono continuare oltre 20 e anche dopo READY; nessuna apertura automatica del risultato durante il gesto.

Un affinamento coerente, con stesso seed e vincoli più stretti, trasferisce nella nuova sessione solo le evidenze compatibili, conservando riferimenti e date originali, senza fabbricare nuove ricevute. Non trasferisce la stabilità già acquisita. Cambio direzione, reset esplicito/nuovo seed, ricerca conclusa e righe legacy non compatibili ripartono da evidenza nuova. La storia precedente non viene cancellata.

## Cache, letture e modifiche

- Profilo, Vault e Per te: chiavi React Query con owner; invalidazione su mutazioni confermate. Profilo/Vault riletti al ritorno; Per te ha cache 5 minuti e ordine deterministico finché dati/segnali restano uguali.
- Editor: bozza con digest iniziale; 409 se obsoleta. La proposta AI permanente richiede consenso esatto, non un salvataggio qualunque.
- Cache backend utente solo nella transazione/per owner; cache pubbliche di schema/vocabolario 30s. Nessuna cache globale di profili o conversazioni.
- Handoff d'ingresso facoltativo in RAM, una volta, stesso owner/revisione Auth, massimo 5s; mai persistito con le credenziali.
- Risposte sessione ordinate anche per `updated_at`: una ricevuta READY vecchia non può coprire uno stato successivo che sta affinando la scelta.
- Coda persistente owner-scoped; esito incerto riconciliato con ricevuta, nessun reinvio automatico degli incerti. 24 è capacità tecnica dei pendenti, non soglia del match.

Diagnostica limitata: massimo 200 eventi/log frontend per pagina e 500 richieste diagnostiche backend per processo, più 50 diagnostiche categoriali per termini generati rifiutati. Solo tipi ammessi, tempi, stati, revisioni e UUID tecnici; niente email/token/prompt/conversazioni nei log generici. Gli ID correlano operazioni, non attribuiscono automaticamente l'attore.

## Limiti verificati

Nessuna nuova caratteristica psicologica, similarità sociale inventata o apprendimento permanente da un semplice interesse. Nessuna shell web offline aggiunta. Due account reali non disponibili; tastiera, font grandi, safe area, gesti e ripresa rete fisici non ricertificati. Le prove isolate e le letture live non completano il giro dall'interfaccia reale. I dettagli di evidenze, prestazioni, file e blocchi sono nel rapporto operativo aggiornato.


## Aggiornamento piattaforme — 23 novembre 2026

[Implementazione, limiti e prove](GAAS-PULIZIA-SCOPRI-PIATTAFORME-2026-11-23.md). Nessuna nuova tabella o modifica di policy.

| Passaggio | Origine e conservazione |
|---|---|
| Lista in evidenza | Manifesto pubblico condiviso, basato sugli ID esterni verificati; non è una nuova preferenza dell’utente. Otto servizi attualmente verificati in IT; Hulu senza ID locale selezionabile. |
| Selezione effettiva | Restano gli UUID di `providers` dentro `user_preferences.discovery_settings.platform_ids`. L’espansione grafica non restringe il vocabolario né cancella selezioni secondarie. |
| Onboarding | Campo facoltativo `platform_ids` sull’endpoint esistente. Omissione: comportamento precedente; campo fornito: UUID validati e preferenze esistenti conservate. Nessun onboarding reale eseguito per il collaudo. |
| Configurazione autenticata | `preferred_platform_ids` è derivato per l’utente autenticato. Non entra nella cache pubblica del vocabolario. |
| Intento | I filtri continuano a usare il proprio `platform_ids` e `platform_required`, separati dalle preferenze permanenti. Svuotare il selettore dei filtri rimuove quel vincolo; la formula di ranking resta invariata. |
| Offerte | Provider, modalità, territorio, fonte e data restano dati del catalogo; canali/store non vengono convertiti in abbonamenti inclusi. Nessuna offerta è eliminata dalla presentazione secondaria. |
| Coda | Motore, UUID di richiesta, payload e ricevute invariati. Cambia solo l’avviso: nessun falso successo e nessun retry avviato dall’intervento. |
