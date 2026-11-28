# Raport audytu i wdrożonych poprawek — E-Sprawozdania 1.8.3

Data wydania: listopad 2026  
Wersja aplikacji: **1.8.3**  
Wersja dokumentów prawnych (`LEGAL_DOCUMENTS_VERSION`): **1.8.1** (niezmieniona)

---

## Zakres wdrożenia (F-01 – F-14)

### Priorytet P1
- **F-01 — Ochrona danych przy ponownej próbie zapisu do IndexedDB (`retryIndexedDbPersistence`):**  
  Usunięto ryzyko ślepego nadpisania istniejącej bazy `IndexedDB` przez sesję działającą tymczasowo w pamięci RAM po przejściowym błędzie odczytu. Funkcja `retryIndexedDbPersistence` odczytuje najpierw zawartość `IndexedDB`: jeśli w bazie znajdują się istniejące dane, a `forceOverwriteExistingDb` nie jest ustawione na `true`, przywraca stan z `IndexedDB` lub zwraca wynik `reason: 'existing_db_data'` (`dbRevision`, `existingDocsCount`). Interfejs (`App.tsx`) w takiej sytuacji otwiera dedykowane okno potwierdzenia wymagające pobrania kopii JSON przed ewentualnym wymuszeniem nadpisania bazy.

### Priorytet P2
- **F-02 — Kontrolowana aktualizacja PWA z blokadą w trakcie wrażliwych operacji (`src/utils/pwaUpdate.ts`, `main.tsx`, `App.tsx`):**  
  Zastąpiono automatyczne przeładowanie w `onNeedRefresh` banerem aktualizacji sterowanym przez użytkownika. Aktualizacja jest blokowana podczas generowania PDF, w trybie awaryjnym RAM, przy aktywnym konflikcie rewizji, przed akceptacją regulaminu oraz przy otwartych oknach dialogowych; przed wywołaniem `updateServiceWorker(true)` program oczekuje na zakończenie bieżącego zapisu (`waitForPendingAppStateSave()`).
- **F-03 — Rozdzielenie znacznika pełnej i częściowej kopii zapasowej (`storage.ts`, `zipBackup.ts`, `BackupJsonView.tsx`):**  
  Eksport zawężony do roku szkolnego lub z wyłączonymi bazami dodatkowymi (`isFullBackupScope(options) === false`) zapisuje wyłącznie osobny znacznik `lastPartialBackupExportAt` i nie wycisza 14-dniowego przypomnienia o pełnej kopii (`lastBackupExportAt`).
- **F-04 — Usunięcie wyścigu przy imporcie wniosków i szablonów (`App.tsx`):**  
  Zastąpiono odczyt ze zrzutu stanu i ręczne pomijanie autozapisu (`skipNextAutoSaveRef`) atomowym aktualizatorem funkcyjnym `setState((prev) => ...)`, dzięki czemu równoległe zmiany dokumentów lub profilu podczas importu nie są tracone.
- **F-05 — Bezpieczne odzyskiwanie bazy przy zablokowaniu przez inną kartę (`storage.ts`, `ErrorBoundary.tsx`):**  
  Przed `deleteDatabase` wywoływane jest powiadomienie `BroadcastChannel` (`release_db_for_recovery`), aby inne karty zamknęły swoje połączenia `IndexedDB`. Gdy przeglądarka nadal blokuje usunięcie (`onblocked`), użytkownik otrzymuje jednoznaczny komunikat o zakolejkowaniu operacji przez przeglądarkę. `ErrorBoundary` wymusza automatyczną próbę pobrania awaryjnej kopii JSON przed resetem bazy (a przy niepowodzeniu pobrania wymaga wyraźnego zaznaczenia pola potwierdzenia).
- **F-06 — Spójność dokumentów prawnych:**  
  Zachowano `LEGAL_DOCUMENTS_VERSION = '1.8.1'` oraz datę obowiązywania regulaminu `TERMS_EFFECTIVE_DATE = 'do uzupełnienia przez wydawcę'`.  
  **Uwaga dla wydawcy:** Przed publikacją komercyjną/instytucjonalną wydawca powinien uzupełnić realną datę wejścia w życie regulaminu oraz dane kontaktowe administratora w `src/components/legal/LegalDocumentsContent.tsx` (`TERMS_EFFECTIVE_DATE`, treść dokumentów), `src/utils/storage.ts` (`LEGAL_DOCUMENTS_VERSION`) oraz `REGULAMIN.md`.
- **F-07 — Rozszerzenie testów automatycznych (`Vitest`):**  
  Dodano testy jednostkowe dla scenariuszy F-01, F-02 (`pwaUpdate.ts`), F-03 (JSON i ZIP), F-05/F-11, F-08 (limit 40 arkuszy, zwalnianie canvas, JPEG 0.92, `AbortSignal`), F-10 (`formatLocalDateTag`) oraz F-12 (`persistedAnywhere === false`).

### Priorytet P3
- **F-08 — Optymalizacja pamięci, limit i anulowanie eksportu PDF (`pdfExport.ts`, `PdfProgressBar.tsx`):**  
  Dodano natychmiastowe zwalnianie pamięci płócien (`width = 0; height = 0`) w blokach `finally`, kompresję stron `'JPEG'` o jakości `0.92` z fallbackiem `'PNG'`, limit `MAX_PDF_SHEETS_PER_RUN = 40` na jedno uruchomienie oraz obsługę `AbortSignal` z przyciskiem **„Anuluj”** w pasku postępu.
- **F-09 — Opóźnione (debounce) wyliczanie rozmiaru kopii w `BackupJsonView.tsx`:**  
  Przeniesiono kosztowne budowanie podglądu JSON/ZIP poza synchroniczny `useMemo` do opóźnionego o `180 ms` efektu z informacją o przeliczaniu rozmiaru, eliminując zacinanie interfejsu przy przełączaniu zakładki.
- **F-10 — Lokalna data kalendarzowa w nazwach plików (`importLimits.ts`, `storage.ts`, `zipBackup.ts`, `supervision.ts`):**  
  Zastąpiono daty UTC (`toISOString().slice(0, 10)`) wspólną funkcją `formatLocalDateTag()` używającą lokalnego czasu użytkownika.
- **F-11 — Zamykanie osieroconych połączeń IndexedDB (`storage.ts`):**  
  Jeśli `openDatabase()` odrzuci obietnicę po zdarzeniu `onblocked` lub `onerror`, a późniejsze `onsuccess` nadal dostarczy uchwyt `IDBDatabase`, połączenie jest natychmiast zamykane, aby nie blokować przyszłego odzyskiwania bazy.
- **F-12 — Raportowanie błędów zapisu akceptacji regulaminu (`storage.ts`, `App.tsx`):**  
  `acceptTermsAndConditions` zwraca jawne flagi trwałości (`persistedToIndexedDb`, `persistedToLocalStorage`, `persistedAnywhere`). Gdy obie warstwy zapisu zawiodą, aplikacja wyświetla czytelne ostrzeżenie o tymczasowej sesji.
- **F-13 — Higiena repozytorium i konfiguracja `og:image` (`vite.config.ts`, `tsconfig.json`, `index.html`):**  
  Usunięto `public/assets/`, `docs/aistudio/`, `bun.lock`, nieużywany alias `@/*` oraz względne ścieżki `./pwa-512x512.png` z `index.html`. Historyczne raporty przeniesiono do `docs/`. Bezwzględne adresy `og:image`/`twitter:image` są wstrzykiwane wyłącznie podczas budowania z ustawionym `VITE_SITE_URL` lub w środowisku GitHub Actions (`GITHUB_REPOSITORY`).
- **F-14 — Dokumentacja ograniczeń `<meta>` CSP (`index.html`, `README.md`):**  
  Udokumentowano fakt, że dyrektywa `frame-ancestors` nie działa w znaczniku `<meta http-equiv="Content-Security-Policy">` — pełna ochrona przed osadzaniem w ramce (`clickjacking`) wymaga nagłówków HTTP po stronie serwera.
