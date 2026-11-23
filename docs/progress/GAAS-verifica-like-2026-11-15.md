> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — verifica di un singolo Like dall'interfaccia

Data: 15 novembre 2026. Repository: `gaas-recovered`, ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`.

## A. Esito

**Un solo click Like eseguito dall'interfaccia su `Greenland 2: Migration`. La decisione è persistita e viene riletta dal backend autenticato dopo ricarica.** Per la coppia utente/contenuto esiste una sola riga `swipes`, con azione `like`, ancora presente dopo ricarica con lo stesso identificativo di riga.

Questo non significa una sola operazione SQL: il comportamento esistente ha prodotto due richieste collegate al medesimo click, `LONG_VIEW` e swipe `right`, entrambe con upsert sulla stessa coppia. Sono osservati una sola decisione finale e nessun duplicato, non un unico evento di scrittura.

Nessun secondo Like, altra decisione manuale, cancellazione o ripristino dei dati. Nessuna modifica funzionale al codice.

## B. Evidenze separate

### Preparazione e stato iniziale

- Letto il rapporto di verifica UI; git status conferma le 12 modifiche preesistenti e `.venv-audit/` non tracciata. Nessun `AGENTS.md` applicabile trovato negli antenati o nel codice del progetto.
- La scheda precedente non era più disponibile; è stata aperta la stessa app locale. La sessione salvata è stata recuperata senza nuovo login.
- Categoria Film selezionata nell'interfaccia. Card scelta: `Greenland 2: Migration`, presente nel catalogo e nella risposta Feed autenticata prima del click.
- Identità ricavata dal Bearer realmente inviato dall'app, verificato tramite Supabase `/auth/v1/user`. Gli identificativi di utente, contenuto e riga sono stati tenuti soltanto nella memoria dell'osservatore per i confronti.
- Letture preliminari in transazione `READ ONLY`: zero decisioni per la coppia selezionata, zero righe Vault per quel contenuto, profilo e preferenze già presenti.
- La risposta Film iniziale conteneva 10 elementi. Lo stato iniziale del gusto, dei conteggi e del profilo è stato tenuto in memoria, senza salvarne i valori personali.

### Richiesta e feedback UI

`frontend/app/tabs/feed.tsx` collega il pulsante Like a `swipe('right')`; `recordSwipe` invia `POST /swipes` con `content_id` e `swipe_type=right`. La route usa l'identità della dipendenza `current_user`, non un user_id fornito dal client.

È stato eseguito esattamente un click sul pulsante Like della card scelta. L'interfaccia ha mostrato subito la card `Shelter`, prima delle conferme di salvataggio raccolte successivamente. Questo è coerente con il codice, che aggiorna `decisions` prima di attendere le richieste asincrone.

| Richiesta prodotta dall'unico click | Esito | Risultato mirato |
|---|---|---|
| `POST /interaction`, `interaction_type=LONG_VIEW` | HTTP 200 | Stesso contenuto scelto e stesso account verificato; crea la riga `like` e aggiorna il gusto |
| `POST /swipes`, `swipe_type=right` | HTTP 200 | Stesso contenuto e account; upsert sulla stessa coppia, senza duplicato |

La risposta dello swipe riporta `interaction_saved=true`, `taste_updated=true`, `vault_updated=false`, `should_trigger_match=false`, `match_type=NONE`. Non è stata osservata una conferma separata di salvataggio nella UI; il feedback visibile è stato l'avanzamento alla card successiva.

### Scrittura e identità

`backend/app/api/routes/swipes.py` converte `right` in `like` e usa `ON CONFLICT DO UPDATE` sul vincolo `swipes_user_id_content_id_key`, cioè `(user_id, content_id)`, seguito da commit.

Le letture mirate dopo le richieste hanno confermato:

- una riga per la coppia selezionata;
- azione finale `like`;
- stesso account Supabase verificato del Feed iniziale;
- incremento del totale swipe dell'account di **uno**;
- stesso identificativo della riga confermata dallo swipe anche dopo ricarica;
- nessun duplicato per la coppia.

### Rilettura dopo ricarica

È stata eseguita una ricarica completa della pagina, poi riselezionata la categoria Film. Nessun ulteriore click Like o altro gesto decisionale.

**a. Database:** la riga era ancora presente prima e dopo le query Feed successive alla ricarica, con azione `like`, medesima coppia e medesimo identificativo di riga. Il conteggio della coppia è rimasto uno.

**b. Backend autenticato:** le nuove richieste Feed hanno portato il Bearer, verificato per lo stesso account, e hanno restituito HTTP 200. Un listener diagnostico SQLAlchemy, attivo soltanto nel contesto dell'app reale e non delle query aggiuntive dell'osservatore, ha confermato l'esecuzione della SELECT con subquery `swipes.content_id`, filtro `swipes.user_id` corrispondente all'identità verificata e clausola di esclusione `NOT IN`.

Il codice `backend/app/api/routes/feed.py` esclude i contenuti contenuti in tale subquery. La risposta Film è passata da 10 a 9 elementi e non include più il contenuto selezionato. La conclusione sulla rilettura usa insieme riga persistita, query effettivamente eseguita per l'utente e risposta autenticata; non usa la sola assenza della card.

**c. Interfaccia:** dopo ricarica rimane accessibile senza login; riselezionando Film mostra `Shelter` con immagine caricata. Non mostra più la card scelta nella posizione corrente. Non esiste nel percorso esaminato una schermata cronologia o una route GET dedicata che restituisca esplicitamente quel Like con la sua azione: la rilettura applicativa verificata è quella usata dal filtro Feed.

## C. Effetti collegati effettivamente osservati

| Dato | Dopo LONG_VIEW | Dopo swipe e ricarica |
|---|---|---|
| Righe decisione per la coppia | 1, `like` | 1, `like` |
| Totale decisioni dell'account rispetto a prima | +1 | +1 |
| Chiavi dei pesi gusto modificate | 4 | 4 |
| Somma degli incrementi dei pesi rispetto a prima | +3,75 | +7,50 |
| Categorie preferite | invariate | invariate |
| Totale Vault | invariato | invariato |
| Voce Vault per il Film scelto | assente | assente |
| Timestamp aggiornamento profilo | invariato | invariato |

Il client invia LONG_VIEW quando il click avviene dopo almeno 8 secondi sulla card. `interactions.py` mappa LONG_VIEW ad azione `like` e chiama l'aggiornamento gusto come un `right`; lo swipe richiama poi lo stesso aggiornamento. È quindi un doppio incremento del gusto per questo singolo click, pur con una sola riga decisione finale.

Il test certifica soltanto la semantica corrente di Like. Non certifica una distinzione di prodotto fra interesse e valutazione di un contenuto già consumato: il payload `right` non porta questa distinzione.

L'apertura/rientro nel Feed ha inoltre generato richieste automatiche a `/sessions`, che nell'implementazione corrente rispondono senza persistere sessioni. Nessuna richiesta a onboarding o modifica Vault è stata eseguita durante la prova.

## D. Limiti e diagnostica

Nessun blocco di persistenza o rilettura riprodotto in questa prova. Il criterio è raggiunto per una sola decisione finale senza duplicati; si evidenziano separatamente i due upsert collegati al click.

Non sono verificati isolamento fra account, gestione dei retry, comportamento dopo scadenza del token, o scritture concorrenti. Il vincolo univoco osservato non sostituisce queste prove. Non è stato ripetuto il Like per testare l'idempotenza.

La UI avanza prima del risultato del backend. Nella prova il salvataggio è poi riuscito; l'avanzamento da solo non sarebbe una conferma affidabile. Dopo ricarica la categoria torna inizialmente a Libri: è stato riselezionato Film senza modificare il codice.

La diagnostica è contenuta nel file esterno `gaas_like_observer.py`: inoltra gli stessi messaggi ASGI senza modificare le risposte, legge il DB in transazioni read-only e registra soltanto esiti, conteggi e booleani. Non salva identificativi utente, token o preferenze complete. Un errore iniziale di gestione di oggetti ORM nell'osservatore è stato corretto **prima** del click; le letture diagnostiche fallite non sono state usate come stato iniziale. Le due rilevazioni iniziali valide, avviate da richieste Feed concorrenti, hanno entrambe confermato zero decisioni e zero voci Vault per la coppia.

Evidenze sanitizzate: `gaas-like-test-evidence-sanitized.json`. Il journal originale conserva anche gli errori diagnostici preliminari, senza segreti. I file applicativi sono invariati rispetto agli hash iniziali; le 12 modifiche locali sono preservate.

Nessuna migrazione, modifica a policy/schema/chiavi/password, ingestion, chiamata LLM a pagamento, push o deploy.

Al termine l'osservatore è stato arrestato, eliminando dalla memoria del processo i confronti riservati. Il backend ordinario è stato riavviato e verificato con health HTTP 200; l'app resta disponibile localmente. La decisione e gli effetti sul gusto sono stati lasciati intatti.

## E. Un solo prossimo intervento minimo

**Legare l'avanzamento della card alla conferma del salvataggio**, in `frontend/app/tabs/feed.tsx`, senza cambiare in quel passaggio la semantica delle azioni o il ranking.

Criterio di accettazione: un Like confermato avanza la card una sola volta; se la richiesta fallisce o resta incerta, la card non viene presentata come già elaborata e l'app non reinvia automaticamente la decisione. La correzione non è stata applicata durante questa prova.
