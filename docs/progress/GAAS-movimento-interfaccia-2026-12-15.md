# GAAS — Comandi fissi e transizioni, 15 dicembre 2026

Intervento nel worktree della mascotte sul ramo codex/gaas-companion-2d. La preview serve il bundle entry-f9a436d584d8bb2be07c1bac69cc1a19.js. PC e iPhone sulla stessa rete usano lo stesso export. Il controllo del database attraverso la preview ha restituito ok=true.

| Area | Frizione osservata | Intervento |
|---|---|---|
| Scopri e swipe | Azioni e Chat erano discendenti della card trasformata. Durante il gesto il cuore si spostava con il poster. | Il dock è un livello fisso sopra il poster. Il titolo riserva lo spazio misurato del dock, con flusso separato per altezze ridotte o testo grande. Il poster resta l’area dei quattro gesti. |
| Chat, filtri e categorie | La transizione poteva partire prima che la nuova card entrasse nel layout. Nella Chat il salto ai nuovi messaggi era immediato. | La nuova card entra in 310 ms quando la revisione confermata è visibile. Invio, back e filtri hanno riscontro alla pressione. Il salto animato è volontario. Risposte informative e lettura dello storico mantengono il comportamento precedente. |
| Già visto e dettagli | Il pannello Già visto compariva di colpo e Annulla non era esposto come pulsante. Le misure della geometria di origine potevano trattenere l’inizio dei dettagli fino a 120 ms. | Ingresso del pannello in 170 ms, pulsanti accessibili con feedback. Budget della sola misura ridotto a 32 ms, con fallback già disponibile. La parallasse dei dettagli usa lo stesso gestore animato di Profilo e Per te. |
| Per te | Scorrimento, profondità e paginazione erano già animati. Una nuova selezione sostituiva i contenuti di colpo. | Transizione breve sui cambi effettivi della selezione o categoria. I gesti di scorrimento mantengono la risposta diretta. |
| Profilo | L’header su scroll, i gusti e le statistiche avevano già movimento. I passaggi interni delle impostazioni erano bruschi. | Transizione del solo contenuto quando cambia pannello e pressione visibile sulle righe delle impostazioni. Nessun montaggio forzato della pagina. |
| Vault | La griglia, il pannello e i filtri avevano già animazioni. Passare da azioni a dettagli sostituiva il contenuto immediatamente. Ogni evento di scroll aggiornava tutte le coordinate delle schede misurate. | Transizione interna di 170 ms e conversione delle coordinate soltanto quando serve animare la griglia. La posizione di lettura viene recuperata alla chiusura del pannello. |
| Ingresso, onboarding, barra inferiore e Match | Già presenti entrate, mascotte, indicatore attivo delle tab e scena Match. | Gli effetti già presenti sono conservati. Le transizioni di entrata condivise lasciano procedere il lavoro in coda nell’interfaccia. |

## Riscontri

- **Swipe a 390 px, Chromium con input touch simulato.** Nello stesso gesto la coordinata orizzontale del cuore cambiava di 31,7 px. Dopo la separazione si sposta di 0 px su entrambi gli assi, mentre continua a muoversi la locandina. È una misura geometrica.
- **Chat in Chromium con risposta simulata.** La nuova card entra da opacità 0,78 a 1. Con Riduci movimento è a opacità 1 dal primo fotogramma osservato. In una cronologia da 80 messaggi, l’arrivo di una risposta lascia invariata la posizione di lettura. Il pulsante di ritorno ai nuovi messaggi raggiunge il fondo. Bolla locale, sei campioni utili, mediana 37,6 ms e p95 51,2 ms.
- **UI di prova.** Scopri a 320/390/430 px, testo ingrandito e altezza ridotta. Provati tap sul salvataggio, pannello Già visto, dettagli, cambio pannello Profilo e Vault e navigazione orizzontale di Per te. Le azioni di prova usano dati sintetici.
- **Preview autenticata desktop.** Verificati dock separato con quattro azioni, apertura e ritorno dalla Chat, carosello, impostazioni Profilo e lista Vault. Il collaudo ha usato sole letture. TypeScript, export web e 104 test mirati superati.
- **Limite.** Safari fisico, FPS del dispositivo, velocità del backend e tempo reale al Match richiedono misure dedicate. L’intervento riguarda l’interazione e la presentazione.

[Prima, durante lo swipe](../../frontend/build/motion-evidence-20261215/before-durante-swipe.png) · [Dopo, durante lo swipe](../../frontend/build/motion-evidence-20261215/after-durante-swipe.png) · [Scopri a riposo](../../frontend/build/motion-evidence-20261215/discover-dock-390.png)

[Preview PC](http://localhost:8081) · [Preview iPhone sulla stessa Wi-Fi](https://192.168.1.223:8443)
