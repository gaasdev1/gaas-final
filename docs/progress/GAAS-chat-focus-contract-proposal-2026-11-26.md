# Proposta minima da coordinare — Chat immediata e focus

Aggiornamento 27 novembre: estensione locale implementata e verificata nei test
isolati. Il coordinamento con Guido è stato rimandato su indicazione dell'utente
“pensaci dopo”; revisione del collaboratore ancora aperta, nessun push.
Nessuna migrazione necessaria: conversazione e risposta operazione sono già JSON.
ID e ricevute preesistenti preservati.

## Necessità dimostrata

- ChatRequest ha già request_id, selected_content_id e proposed_content_ids, ma
  non distingue riferimento esplicito da nuova ricerca/contesto automatico.
- Le voci conversation non hanno ID/operation_id: il client usa key={i} e non
  può riconciliare in modo certo due testi uguali con una bolla locale.
- La risposta ha operation/feed_updated, sufficienti per la navigazione dopo
  applicazione, ma manca una correlazione esplicita per chiarimenti di focus.
- La release attuale è per operazioni scadute; un cambio focus durante RUNNING
  non annulla il diritto della vecchia operazione di applicare l'intento.

## Estensione proposta, retrocompatibile

1. `ChatRequest.focus` opzionale: `auto | title | independent`, default assente.
   Il riferimento continua a usare selected_content_id verificato dal catalogo.
   Per independent: nessuna card proposta come contesto implicito; intento di
   partenza temporaneo pulito, gusti permanenti conservati. Congelare il payload.
2. Risposta chiarimento: `focus_question` opzionale con operation ID e messaggio
   originale; nessuna modifica all'intento/Feed. Due scelte client: title e
   independent. La scelta riprende la richiesta originale, non una frase generica.
3. Nuove voci conversation: `id` stabile e `operation_id`, senza riscrivere lo
   storico. I vecchi messaggi ricevono identità solo di presentazione compatibile.
4. Cancellazione esplicita owned dell'operazione attiva su cambio focus: riusare
   il fence ABANDONED, senza retry o nuova chiamata AI automatica. Se il commit
   ha già vinto, restituire COMPLETED e rileggere; nessun rollback simulato.
5. Le risposte includono request_id e l'esito strutturato. Navigazione client
   soltanto per quell'operazione applicata, revisione corrente e Chat ancora aperta.

Compatibilità critica: i nuovi campi assenti non devono entrare nel digest dei
payload vecchi, altrimenti il replay di un'operazione salvata verrebbe rifiutato.
Le vecchie ricevute restano leggibili. Non aggiungere conferme parziali inventate.

## File e criteri di accettazione

Backend: discovery/contracts.py, api/routes/discovery.py,
discovery/chat_operations.py; parser/AI soltanto dove necessario per focus e
riuso della grammatica deterministica esistente. Nessuna modifica Match/ranking.

Frontend indipendente: outbox locale account-scoped con ID stabile; bolla prima
di storage/HTTP, stato locale onesto e composer liberato senza cancellare una
nuova bozza. Recupero da storage e ricevute esistenti, niente reinvio automatico.

Test isolati prima di applicare il contratto: payload legacy/replay invariati;
focus title/independent/ambiguo; zero mutazioni prima della scelta; annullamento
vs commit concorrente; account diverso rifiutato; bolla riconciliata una sola
volta; risposta tardiva non naviga né sovrascrive stato più recente.
