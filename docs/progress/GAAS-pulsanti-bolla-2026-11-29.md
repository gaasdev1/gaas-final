# GAAS — pulsanti morbidi e navigazione a bolla

Modifiche locali precedenti preservate, comprese le ottimizzazioni Chat non committate. Nessun commit, push, deploy, nuova dipendenza o modifica a backend, algoritmo, filtri, persistenza applicativa o flussi in questo intervento.

| Area | Modifica | Controllo |
|---|---|---|
| Navigazione | Pillola al94% della larghezza, massimo560px, margine inferiore almeno8px o safe area; bolla attiva160ms, quattro etichette conservate | App autenticata a320/390/430px e desktop; cambi sezione reali |
| Pressione | Controllo condiviso:75ms fino a0,965, ritorno elastico smorzato; nessuna attesa prima dell'handler | Stati e callback nelle regressioni; nessun nuovo swipe o salvataggio di collaudo |
| Altri pulsanti web | Feedback su tutti i ruoli button/tab, touch minimo44, durata110ms; proprietà scale separata dai transform esistenti | Composer, navigazione, controlli di selezione; stato disabilitato preservato |
| Selettori/chip | Film/Serie TV riusa la pressione condivisa; chip interattivi e azioni secondarie coerenti; bordi delle decisioni alleggeriti | Geometria, font scalato e movimento ridotto nei test esistenti |
| Onboarding | Stesse tre domande, icona principale28px e testi facoltativi più brevi; pulsante primario arrotondato | TypeScript e regressioni; nuovo onboarding reale non eseguito |

La barra rimane nel flusso del layout: non è un overlay aggiunto sopra la card. A320×700 i tab misurati sono circa72,8×54,4px; Chat termina a616px e i tab iniziano a632,8px. A390×500, campo e invio Chat restano dentro la finestra, entrambi alti48px e con fondo488px. È una finestra ridotta con input focalizzato, **non una tastiera Safari fisica**.

Contrasto e identità: palette e font invariati; testo chiaro nella bolla, secondario leggibile su superficie obsidian, lime riservato a selezione e azione principale. Nessun loop luminoso. Con movimento ridotto niente scala di pressione né transizione della bolla; feedback statico e focus leggibili conservati. Non sono stati rimossi i blocchi contro doppi invii: disabilitato non significa “cliccabile comunque”.

Rapporti dei colori effettivi: testo/bolla12,36:1; secondario/superficie6,47:1; testo scuro/lime17,27:1. Export telefono rigenerato pulendo esclusivamente la cache Metro: il primo export riusava i valori pubblici della build PC. Verificati marker telefono, API relativa `/api`, hash diverso dal PC e corrispondenza fra file e risposta HTTPS. Nessuna pulizia dello storage dell'app.

251 test frontend e TypeScript superati. Due test del server preview superati; il primo tentativo nel sandbox era limitato dalla rimozione della directory temporanea, ripetuto validamente fuori da quel limite. I test di navigazione e categoria sono stati adattati alla primitiva animata mantenendo callback, geometria, long press e selezione. Nessun test DB necessario per questa modifica grafica.

Screenshot autentici in `../gaas-bubble-20261129/`: `before-390.jpg`, `after-final-390.jpg`, `after-final-320.jpg`, `after-final-430.jpg`, `after-desktop.jpg`, `chat-short.jpg`. Prima/dopo a390×844; il contenuto del catalogo è variato durante il collaudo, quindi il confronto riguarda layout e controlli, non qualità o caricamento delle immagini. I primi screenshot intermedi con l'icona attiva coperta sono esclusi dalla consegna: corretto l'ordine dei livelli e rigenerata la build.

Copie conservate nel repository per la revisione GitHub: [prima390](../images/bubble-20261129/before-390.jpg), [dopo390](../images/bubble-20261129/after-final-390.jpg), [320](../images/bubble-20261129/after-final-320.jpg), [430](../images/bubble-20261129/after-final-430.jpg), [desktop](../images/bubble-20261129/after-desktop.jpg), [Chat a finestra bassa](../images/bubble-20261129/chat-short.jpg).

File: `frontend/components/{NavigationBar,Motion,MotionChoice,ActionButton,CategorySwitch,DecisionActions,MobileUI}.tsx`, `frontend/config/control-motion.ts`, `frontend/app/{_layout,onboarding}.tsx`, tre test frontend pertinenti. `tools/preview_assets.py` impedisce di conservare in cache l'indice HTML della sola preview: durante il controllo il browser aveva caricato un vecchio indice. Storage, sessioni e ricevute non sono stati cancellati.

Export finali `bubble-final-web-20261129` e `bubble-final-phone-20261129`. Verifica della build realmente servita e relativi hash in `../gaas-bubble-20261129/builds.json`; non basta il nome della cartella. Preview telefono sulla stessa Wi-Fi all'indirizzo attuale `https://192.168.1.32:8443`, certificato locale gestito dall'utente sul dispositivo.

Limiti: prove browser responsive, non iPhone fisico; testo ingrandito e movimento ridotto verificati nelle simulazioni di componenti, non certificati su Safari. L'account completato non è stato riportato all'onboarding. Prossima prova minima: Safari fisico con tastiera e testo ingrandito, senza nuove decisioni.

Beta: `[█░░░░░]`1/6 criteri A–F già chiuso(B), invariato. Nessuna percentuale complessiva dell'app derivata dal restyling.
