# Match: pausa finale e generi richiesti — 27 novembre 2026

## Mappa

| Punto | Fatto | Evidenza | Limite |
|---|---|---|---|
| Finale troppo rapido | Tre secondi di movimento, poi 1,4 secondi sul poster e sul titolo completi | Test del vero hook con clock controllato; scena ancora aperta durante tutta la pausa | Nuova durata non osservata su iPhone fisico |
| Azioni durante la pausa | Restano utilizzabili; skip termina subito | Test skip durante la pausa, completamento singolo, uscita dalla schermata e movimento ridotto | Nessuna nuova scelta reale eseguita |
| Alternative drama | I generi estranei non aggiungono più supporto positivo da profilo, giudizi e interessi di sessione quando la ricerca specifica un genere; contributo esplicito di concentrazione sui generi richiesti | Test sintetici e confronto in uno stesso snapshot Film reale READ ONLY | Non garantisce risultati sempre diversi con input identici |
| Consegna | 193 test backend, 201 frontend, TypeScript e due export riusciti | Backend locale e preview aggiornati; verifica degli asset serviti | Collaudo autenticato/browser e fisico non certificati |

## Cause accertate

La caption del reveal raggiungeva la completa visibilità all'ultimo istante del
clock, coincidente con la chiusura della scena. Rallentare uniformemente la
rotazione non risolveva l'assenza di un momento finale stabile.

La ricerca Film esaminata conteneva correttamente il genere Dramma, sia nella
sessione sia nell'intento salvato. Il titolo Pokémon segnalato possiede anche il
genere Dramma nel catalogo; una singola consultazione della fonte configurata
ha confermato gli stessi sei generi. Non dimostrata una corruzione del catalogo,
né una perdita del genere nel passaggio dalla Chat.

Il filtro ammetteva quindi il titolo legittimamente. Il punteggio premiava anche
generi aggiuntivi non richiesti, favorendo film multigenere affini ai gusti generali.
La somma dei segnali positivi poteva riportare spesso gli stessi titoli in alto.

## Correzione circoscritta

La scena mantiene rotazione, sweep, precaricamento e clock di movimento di
3.000 ms. La chiusura automatica avviene a **4.400 ms**, dopo 1.400 ms di pausa
sul quadro finale. Le azioni sono già disponibili; nessuna attesa obbligatoria
prima di poter scegliere o saltare. Movimento ridotto non applica la pausa.
Presentazione una sola volta e registrazione del completamento restano invariate.

Nel ranking con generi espliciti, i contributi positivi di genere si concentrano
sull'intersezione con la ricerca. Sono conservati i contributi negativi, anche
per generi esterni alla richiesta, e il contributo diretto per il titolo scelto.
Un contributo trasparente `intent_genres` vale quattro volte il rapporto fra
generi corrispondenti e generi del titolo: è una regola di pertinenza, non una
probabilità né una dichiarazione editoriale sul genere principale del film.
La provenienza è identificata da `adaptive-v2-explicit-genres`.

Senza generi espliciti il comportamento precedente è conservato. Nessun divieto
generale sull'animazione, nessuna esclusione per titolo o franchise, nessuna
rotazione casuale per far sembrare nuove le alternative. Soglie di READY,
dimensioni, stabilità, transazioni, ricevute e idempotenza non modificate.

## Confronto sul caso Film

Stesso snapshot REPEATABLE READ READ ONLY, stessi 469 candidati idonei e nove
decisioni di sessione. Il confronto riguarda una ricerca salvata osservata durante
la diagnosi; non è una prova dell'account attualmente visibile sul telefono.

| Prima | Dopo |
|---|---|
| Rio 2096 — Una storia d'amore e furia | Mademoiselle |
| Mademoiselle | Rio 2096 — Una storia d'amore e furia |
| Pokémon — Diancie e il bozzolo della distruzione | L'amante |

Nessun risultato del confronto è stato scritto nel database. La presenza di Rio
resta spiegabile con i suoi generi e con le evidenze: non viene imposto un divieto
sui titoli animati. I risultati già salvati non sono stati riscritti: la nuova
regola interviene nei successivi calcoli ordinari del Match. La sola ricarica
di una vecchia selezione può quindi mostrare le alternative storiche.

## Verifiche

- **193 test backend passati**, 100,120 s, database locale isolato e nessuna AI reale.
- **201 test frontend passati**; TypeScript e build desktop/telefono riusciti.
- Nuovi casi: drama contro gusti animazione; ricerca esplicita animazione ancora
  premiata; giudizi negativi e interesse diretto conservati; quadro finale fermo
  fino al termine della pausa; skip durante la pausa senza replay.
- Nessuna nuova dipendenza, migrazione, ingestion o modifica dei dati reali.
- I sorgenti dello sprint prestazioni controllati col suo manifest sono invariati
  tranne `adaptive.py`, oggetto esplicito di questa correzione.
- Il limite d'uso degli strumenti browser impedisce ancora una nuova verifica
  visiva autenticata. Non sostituita con chiamate API o screenshot isolati.

## File

- `frontend/services/cinematic-motion.ts`: durata della pausa finale.
- `frontend/components/MatchCinema.tsx`: timer di chiusura separato dalla fine del movimento.
- `backend/app/discovery/adaptive.py`: pertinenza dei generi espliciti nel ranking.
- `frontend/tests/cinematic-motion.test.cjs`: ciclo di vita e pausa.
- `frontend/tests/perfect-alignment-harness.tsx`: durata del collaudo coerente con i 4,4 secondi.
- `backend/tests/test_adaptive.py`: regressioni del caso drama e conservazione dei segnali.

Artefatti in `GAAS/gaas-match-refinement-20261127`: confronto di ranking, log test,
export e verifica degli asset finali. Nessun commit, push o deploy.

Prossima verifica unica: osservare il finale e le alternative del prossimo Match
ordinario su iPhone, senza rigenerare o cancellare le scelte storiche per la prova.
