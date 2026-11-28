# Raport naprawczy — E-Sprawozdania 1.8.4

Data wydania: listopad 2026  
Wersja aplikacji: **1.8.4**  
Wersja dokumentów prawnych (`LEGAL_DOCUMENTS_VERSION`): **1.8.1** (niezmieniona)

---

## Zakres wdrożonych zmian (Etapy 1–4)

### Etap 1 — Błąd A-01 (ocena rozmiaru eksportu ZIP względem limitów importu)
- **`src/utils/importLimits.ts`:** Dodano czystą funkcję pomocniczą `evaluateZipBackupExport(fullEntryBytes, totalUncompressedBytes)` zwracającą `BackupSizeEvaluation`. Ocenia ona rozmiar pełnej kopii po rozpakowaniu względem `MAX_ZIP_ENTRY_BYTES` (`25 MiB`) oraz łączny rozmiar rozpakowanych wpisów względem `MAX_ZIP_TOTAL_BYTES` (`60 MiB`), z uwzględnieniem progu `80%` (`nearLimit`).
- **`src/utils/zipBackup.ts`:** Wydzielono wewnętrzną funkcję `buildBackupZipPackage(state)` obliczającą `fullEntryBytes` oraz `totalUncompressedBytes` (łącznie z `README-archiwum.txt`). `buildBackupZipBytes(state)` zachowuje dotychczasowy kontrakt (`Uint8Array`), a `buildBackupZipWithStats` oraz `exportStateAsZipWithSummary` zwracają ocenę rozpakowanych danych oraz pole `uncompressedBytes`.
- **`src/components/BackupJsonView.tsx`:** Zaktualizowano opóźnione wyliczanie rozmiaru (`sizeEstimate`), dodano wyświetlanie rozmiaru archiwum `.zip` po rozpakowaniu obok rozmiaru spakowanego oraz poprawiono komunikat ostrzegawczy po pobraniu, by wskazywał rozmiar pełnej kopii po rozpakowaniu i limit `25 MiB`.
- **`src/utils/__tests__/zipBackup.test.ts`:** Dodano testy spójności „eksport → import” dla wysoce kompresowalnych danych (> `25 MiB` po rozpakowaniu przy archiwum < `1 MiB`), test małego stanu oraz testy progów `evaluateZipBackupExport`.

### Etap 2 — Dokumentacja i spójność ścieżek (B-01, B-02, B-04)
- **`docs/RAPORT_AUDYTU_I_NAPRAW_1.8.3.md`:** Skorygowano nieaktualne odwołanie w punkcie F-06 na `src/components/legal/LegalDocumentsContent.tsx`, `src/utils/storage.ts` oraz `REGULAMIN.md`.
- **`REGULAMIN.md`:** Zaktualizowano odniesienie do wersji aplikacji (`1.8.4`) bez zmiany `LEGAL_DOCUMENTS_VERSION` (`1.8.1`) ani zapisu „do uzupełnienia przez wydawcę”.
- **`index.html`:** Zamieniono względne ścieżki `./apple-touch-icon.png` i `./icon.svg` na `%BASE_URL%apple-touch-icon.png` i `%BASE_URL%icon.svg` (zweryfikowane dla `base = '/'` i `VITE_BASE_PATH=/ESpr/`).

### Etap 3 — Opcjonalne ulepszenia (B-03, C-02, C-03, B-05)
- **B-03 (`src/App.tsx`):** Obok leniwego ładowania `AboutView`, `WnioskiDatabaseView` i `DirectorSupervisionView` dodano `React.lazy` + `Suspense` dla `BackupJsonView`, `SharePhrasesModal`, `ExportSupervisionModal` i `SupervisionDiffModal`. Główny chunk produkcyjny zmniejszył się z `1 061,71 kB` (`260,96 kB` gzip) do `965,60 kB` (`240,07 kB` gzip), a Workbox precache nadal obejmuje wszystkie chunki `.js`.
- **C-02 (`src/utils/documentFactory.ts`):** Weryfikacja wykazała, że `createId()` już korzysta z `crypto.randomUUID()` z fallbackiem do formatu `doc_<timestamp>_<random>`; w kodzie i testach brak zależności od prefiksu `doc_`.
- **C-03 (`.github/workflows/deploy.yml`):** Dodano `cache: npm` w kroku `actions/setup-node@v4`.
- **B-05 (`vitest.config.ts`, `src/components/__tests__/uiFlow.test.tsx`):** Dodano `jsdom` i `@testing-library/react` jako `devDependencies` oraz 3 testy UI (`// @vitest-environment jsdom`) dla `ConfirmModal` i przepływu „import → potwierdzenie” / ostrzeżenia ZIP w `BackupJsonView`, zachowując domyślne środowisko `node` dla pozostałych testów.
