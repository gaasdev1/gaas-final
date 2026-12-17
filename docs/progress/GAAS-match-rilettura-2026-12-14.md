# GAAS — Match rilevato ma non aperto, 14 dicembre 2026

## Causa riprodotta

In Scopri una decisione confermata ha restituito una sessione READY. La scena aspettava la rilettura autenticata di `GET /sessions/{id}`. Nella build precedente, se quella lettura veniva annullata, il Feed mostrava «Non riesco a rileggere la sessione» e non riprovava finché non cambiava un’altra dipendenza. Il test di riproduzione ha osservato un solo tentativo di lettura, nessuna scena e il risultato ancora raggiungibile dall’icona Match.

La coda può invalidare le letture in volo quando conferma uno swipe successivo. Questa è una causa concreta di annullamento nel client. Il codice della risposta dei due episodi raccontati dall’utente non era disponibile, quindi il nesso con quei singoli episodi resta da confermare.

## Correzione

- `frontend/services/guided.ts` ritenta una sola volta una lettura transitoria del Match. Controlla che account, revisione, categoria e sessione coincidano ancora. La lettura non blocca gli swipe. La presentazione richiede ancora un risultato verificato.
- `frontend/app/tabs/feed.tsx` separa la rilettura della scena dalla conferma della scelta. Se la verifica fallisce ancora, l’icona Match consente di riprendere il risultato. Una spiegazione breve compare soltanto se l’utente apre il Match e la lettura fallisce. In caso di scelta a esito incerto, la verifica resta accanto al risultato. Nel dialogo «Già visto», il recupero rimanda a Guardati.
- `DecisionActions.tsx`, `ContentDetails.tsx`, `MatchSelection.tsx` e `MatchAlternative.tsx` presentano la verifica nel comando di salvataggio interessato. Quel comando porta al Vault e non reinvia il salvataggio incerto.

Le verifiche ripetono soltanto letture. Ranking, soglie, ricevute, logica di scelta e backend sono rimasti invariati.

## Verifiche

| Scenario | Prima | Dopo in Chromium isolato a 390 px |
|---|---|---|
| Prima verifica annullata | Un tentativo, scena assente, avviso in Scopri | Due letture, scena aperta, skip e ritorno alle card disponibili |
| Due risposte 503 | Il primo errore interrompeva l’apertura | Due tentativi automatici. Al tocco sull’icona, nuova lettura riuscita e scena aperta |
| Proposta superata nel frattempo | La rivalidazione restava necessaria | Nessuna apertura dopo che il server ha restituito la sessione ACTIVE |

94 test mirati, TypeScript ed export web superati. WebKit locale non è partito, quindi iPhone fisico resta da verificare. Nessuna decisione reale di prova.

La preview PC e iPhone serve `entry-e7755d5ba4712097fb13ea32f2ec0659.js` e `/health/db` risponde `ok=true`. La scheda già aperta mentre si usava GAAS manterrà la build che ha caricato fino al prossimo aggiornamento della pagina.
