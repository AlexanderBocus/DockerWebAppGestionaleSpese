# Gestionale Finanza Personale

## Panoramica

**Gestionale Finanza Personale** è un'applicazione mobile per la gestione delle proprie finanze: entrate e uscite, progetti di risparmio, abbonamenti e pagamenti ricorrenti, storico completo dei movimenti, report scaricabili in PDF e grafici personalizzabili.

L'app è composta da tre parti:
- un'app mobile (Android/iOS) realizzata con **React Native**;
- un server (API) realizzato in **Python**, che gestisce dati e logica applicativa;
- un **database relazionale MySQL**, pensato per essere ospitato su **XAMPP**.

## Cosa fa l'app (funzionalità principali)

- **Accesso**: registrazione e login con email e password.
- **Entrate e uscite**: registrazione dei movimenti con importo, descrizione, data e categoria. Sono disponibili categorie predefinite (es. Stipendio, Casa, Spesa, Trasporti, Salute, Svago...) e l'utente può crearne di proprie.
- **Progetti di risparmio**: creazione di obiettivi di risparmio con importo target e data obiettivo; registrazione di versamenti e prelievi con calcolo automatico del progresso.
- **Pagamenti ricorrenti / abbonamenti**: gestione di spese ricorrenti (es. Netflix, palestra, software) con frequenza settimanale, mensile, annuale o personalizzata, calcolo automatico della prossima scadenza e possibilità di segnarli come "pagati", con creazione automatica del movimento corrispondente.
- **Storico transazioni**: consultazione di tutti i movimenti con filtri combinabili per periodo, categoria e tipo (entrata/uscita).
- **Report PDF**: esportazione in PDF del resoconto dei movimenti filtrati, scaricabile e condivisibile direttamente dall'app.
- **Grafici e statistiche**: riepilogo entrate/uscite, ripartizione per categoria, andamento nel tempo e avanzamento dei progetti di risparmio, con periodo personalizzabile.

Non sono previsti ruoli utente differenziati (es. admin): ogni utente registrato gestisce esclusivamente i propri dati, isolati da quelli di altri utenti.

## Sicurezza

- Le password non vengono mai salvate né trasmesse in chiaro: sono protette con hashing bcrypt (algoritmo moderno e irreversibile) con salt univoco per ogni utente.
- La password deve avere almeno 12 caratteri; questa regola è imposta lato server e non può essere aggirata modificando l'app.
- L'accesso è protetto da un meccanismo di blocco progressivo dopo ripetuti tentativi di login falliti, per contrastare tentativi automatizzati di indovinare le credenziali.
- I messaggi di errore su login e registrazione sono volutamente generici: non rivelano se un indirizzo email è già registrato nel sistema, per non facilitare tentativi di individuare account esistenti.
- Ogni utente può accedere e modificare solo i propri dati (movimenti, risparmi, pagamenti ricorrenti, categorie personalizzate): è stato verificato che non sia possibile accedere ai dati di un altro utente conoscendone semplicemente l'identificativo.
- Le sessioni sono gestite tramite token di accesso (JWT) memorizzati in modo sicuro sul dispositivo (storage cifrato del sistema operativo), non in chiaro.
- Il sistema è stato sottoposto a una revisione di sicurezza dedicata, che ha individuato e corretto due criticità prima della consegna: un possibile canale di osservazione dei tempi di risposta che avrebbe potuto facilitare l'individuazione di account esistenti, e un valore di configurazione di sicurezza che ora blocca l'avvio del server in un ambiente di produzione se non configurato correttamente.

## Note operative

### Cosa serve per far girare il progetto
- **Database**: XAMPP con MySQL/MariaDB attivo. Lo schema del database e i dati iniziali (categorie predefinite) si importano dai file in `database/` (vedi `database/README.md` per le istruzioni passo-passo tramite phpMyAdmin o riga di comando).
- **Backend**: richiede Python 3.12 e le librerie elencate in `backend/requirements.txt`. Le istruzioni di avvio (creazione ambiente virtuale, configurazione della connessione al database, avvio del server) sono in `backend/README.md`. La configurazione avviene tramite variabili d'ambiente (nessuna credenziale è scritta nel codice); un file di esempio è fornito in `backend/.env.example`.
- **App mobile**: richiede Node.js e Expo. Le istruzioni di avvio sono in `frontend/README.md`; è necessario indicare l'indirizzo di rete del server backend nella configurazione dell'app per poterlo raggiungere da un telefono o da un emulatore.

### Limiti noti e possibili sviluppi futuri
- Il blocco degli accessi dopo tentativi falliti funziona correttamente ma, nella configurazione attuale, è pensato per un server con un solo processo attivo. Se in futuro il servizio verrà distribuito su più server/processi contemporaneamente, questo meccanismo andrà rafforzato con un sistema condiviso (indicazione già raccolta per lo sviluppo futuro).
- I pagamenti ricorrenti con frequenza "personalizzata" utilizzano attualmente un intervallo fisso di 30 giorni tra una scadenza e l'altra, perché non è ancora disponibile in app la possibilità di specificare un intervallo diverso.
- Quando un movimento generato automaticamente da un pagamento ricorrente viene registrato, viene attualmente classificato in una categoria di spesa generica ("Altro") anziché nella categoria specifica del pagamento ricorrente stesso: è un'area di miglioramento già individuata per una versione successiva.
- L'eliminazione di una categoria personalizzata già utilizzata in movimenti esistenti è al momento bloccata dal sistema (a tutela dello storico); la possibilità di riassegnare automaticamente i movimenti a un'altra categoria durante l'eliminazione è predisposta lato server ma non ancora richiamabile direttamente dall'app.
- Non è ancora prevista la verifica dell'indirizzo email in fase di registrazione, né l'autenticazione a due fattori: possono essere aggiunte in una fase successiva se richieste.

## Cosa è stato consegnato

- App mobile completa e funzionante (React Native/Expo) con tutte le funzionalità descritte sopra.
- Server API completo (Python) con autenticazione, tutte le operazioni di gestione dati, generazione PDF e statistiche, corredato da una suite di test automatici (25 test, tutti superati) che verificano i flussi principali.
- Schema del database relazionale pronto per l'importazione su XAMPP, con categorie predefinite già incluse.
- Documentazione tecnica di avvio per ciascuna delle tre parti (`backend/README.md`, `frontend/README.md`, `database/README.md`).
- Revisione dedicata di affidabilità (verifica dell'integrazione tra le tre parti, incluso un test end-to-end su un database reale) e di sicurezza, con le correzioni risultanti già applicate.

**Fuori dallo scope di questa consegna** (elencati sopra come limiti noti): verifica email, autenticazione a due fattori, selezione della categoria di spesa specifica per i pagamenti ricorrenti automatici, gestione dell'intervallo personalizzato per i pagamenti "custom", interfaccia per la riassegnazione categoria in fase di eliminazione.
