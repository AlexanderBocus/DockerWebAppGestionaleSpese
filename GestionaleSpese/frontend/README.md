# Frontend — Gestionale Finanza Personale

App mobile (Expo / React Native + TypeScript) per la gestione delle finanze
personali: entrate/uscite, progetti di risparmio, pagamenti ricorrenti,
storico transazioni, report PDF, grafici e statistiche.

Consuma l'API REST descritta in [`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).
Il client API in `src/api/` è tipizzato 1:1 su quel contratto: se il backend
lo rispetta, l'integrazione non richiede modifiche lato frontend.

## Requisiti

- Node.js LTS (>= 18) e npm
- [Expo Go](https://expo.dev/go) sul telefono (Android/iOS) per testare su
  dispositivo reale, oppure un emulatore Android / simulatore iOS
- Backend FastAPI e MySQL (XAMPP) in esecuzione e raggiungibili in rete
  locale (vedi sotto)

## Avvio

```bash
cd frontend
npm install
npx expo start
```

Da qui: `a` per Android, `i` per iOS (solo su macOS), `w` per web, oppure
scansiona il QR code con Expo Go.

## Variabili d'ambiente

Copia `.env.example` in `.env` e imposta l'URL base dell'API:

```
EXPO_PUBLIC_API_URL=http://<ip-locale-backend>:8000/api
```

- **Emulatore Android**: se il backend gira sulla stessa macchina, usa
  `http://10.0.2.2:8000/api` (alias dell'host dall'emulatore Android),
  **non** `localhost`.
- **Simulatore iOS**: `http://localhost:8000/api` funziona perché il
  simulatore condivide la rete del Mac.
- **Dispositivo fisico (consigliato per testare con XAMPP)**: usa l'IP LAN
  del PC che esegue XAMPP/backend, es. `http://192.168.1.50:8000/api`.
  Trova l'IP con `ipconfig` (Windows) cercando l'adattatore Wi-Fi/Ethernet
  attivo. Telefono e PC devono essere sulla stessa rete e il firewall di
  Windows deve permettere connessioni in ingresso sulla porta 8000.
- Le variabili `EXPO_PUBLIC_*` sono incorporate nel bundle JS a runtime da
  Expo: dopo aver modificato `.env` riavvia `expo start` (necessario un
  riavvio del processo, un semplice reload non basta).

Se `EXPO_PUBLIC_API_URL` non è impostata, il client usa come fallback
`http://localhost:8000/api` (utile solo per web/simulatore sulla stessa
macchina del backend).

## Struttura del progetto

```
src/
  api/          client Axios centralizzato + un modulo per risorsa (auth,
                categories, transactions, savings, recurring, stats,
                reports) + types.ts allineato al contratto REST
  context/      AuthContext (stato sessione, token, login/logout)
  hooks/        hook custom per risorsa (useTransactions, useSavings, ...)
  navigation/   Auth stack, App stack, bottom tabs
  screens/      schermate raggruppate per area (auth, transactions,
                savings, recurring, history, dashboard)
  components/   componenti riutilizzabili (Button, TextField, DateField,
                CategoryPicker, TransactionRow, ProgressBar, ...)
  theme/        design tokens (colori, spaziature, tipografia)
  utils/        validazione, formattazione, conferme
```

## Autenticazione

- Il token JWT ricevuto da `/api/auth/login` viene salvato con
  `expo-secure-store` (keychain/keystore nativo, non AsyncStorage in
  chiaro) e allegato automaticamente come header `Authorization: Bearer
  <token>` dall'interceptor Axios in `src/api/client.ts`.
- Una risposta `401` da qualunque endpoint riporta automaticamente l'utente
  alla schermata di login e ripulisce il token persistito.
- La validazione client-side (email, password minimo 12 caratteri,
  conferma password) è solo un pre-filtro UX: l'esito autoritativo resta
  sempre quello del backend. I `field_errors` restituiti dal backend
  sostituiscono/aggiornano gli errori mostrati accanto ai campi
  corrispondenti (stessa chiave campo: `email`, `password`,
  `password_confirmation`, `full_name`).

## Report PDF

Il download usa `expo-file-system` (API "legacy", ancora supportata in SDK
57) per scaricare il binario `application/pdf` direttamente su disco con
l'header `Authorization` allegato manualmente, poi `expo-sharing` per
aprire/condividere il file. Non passa per Axios perché il download binario
autenticato è più affidabile con `FileSystem.downloadAsync`.

## Note per lo sviluppo

- Niente librerie di state management pesanti: stato applicativo via
  Context API (`AuthContext`) + hook custom per-risorsa che incapsulano
  chiamata API, loading/error state e cache locale minimale.
- Le icone categoria (`icon`) sono nomi Ionicons (coerenti con il seed in
  `database/seed_categories.sql`); se un nome non è riconosciuto da
  `@expo/vector-icons`, i componenti ricadono su un'icona generica
  (`pricetag-outline`) invece di crashare.
