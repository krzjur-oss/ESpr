# Raport naprawczy — E-Sprawozdania 1.8.12

Data wydania: grudzień 2026  
Wersja aplikacji: **1.8.12** (poprzednia: **1.8.11**)  
Wersja dokumentów prawnych (`LEGAL_DOCUMENTS_VERSION`): **1.8.1** (niezmieniona)  
Wersja schematu bazy IndexedDB (`DB_VERSION`): **3** (niezmieniona)

---

## Podsumowanie weryfikacji automatycznej

| Etap weryfikacji | Przed poprawkami (1.8.11) | Po poprawkach (1.8.12) | Status |
| --- | --- | --- | --- |
| Testy automatyczne (`npm test`) | 111 testów w 7 plikach | **124 testy w 7 plikach** (+13) | Zaliczony |
| Kontrola typów TypeScript (`npm run lint`) | brak błędów | **0 błędów** (`tsc --noEmit`) | Zaliczony |
| Budowanie produkcyjne (`npm run clean && npm run build`) | 78 wpisów precache (`3226,34 KiB`) | **76 wpisów precache (`3033,12 KiB`)**, `0` plików `*.md` w `dist/` | Zaliczony |
| Audyt zależności produkcyjnych (`npm audit --omit=dev`) | — | **0 podatności** | Zaliczony |

---

## Zakres wdrożonych zmian (`U-01` – `U-11`)

### 1. Kolejność paczek przy wieloplikowym imporcie do koordynatora (`U-01`)
- **`src/utils/coordinatorSync.ts`:** W funkcji `classifyCoordinatorCardBatch` wprowadzono niedestrukcyjne sortowanie kopii wejściowej listy paczek według `exportedAt` (rosnąco po sparsowaniu daty), z dogrywką po `packageId` i pierwotnym indeksie tablicy. Dodano pole `supersededInBatchCount` zliczające starsze wersje tej samej karty pominięte w ramach jednej partii oraz obsługę tego stanu w `applyCoordinatorBatchDecisions` (`supersededCount`).
- **`src/components/CoordinatorDiffModal.tsx` i `src/components/forms/ZbiorczeEfektyForm.tsx`:** Dodano czytelny komunikat informujący koordynatora o liczbie starszych wersji tych samych kart pominiętych automatycznie z wczytanej partii (zarówno na etapie podglądu różnic, jak i w komunikacie po zastosowaniu importu).
- **Testy:** `src/utils/__tests__/regression.test.ts` (permutacje kolejności paczek 2- i 3-elementowych bez mutacji wejścia), `src/components/__tests__/uiFlow.test.tsx`.

### 2. Zarządzanie fokusem w oknach dialogowych i blokada tła `inert` (`U-02`)
- **`src/hooks/useDialogFocus.ts`:** Utworzono wspólny hook `useDialogFocus(isOpen, containerRef)` oraz mechanizm zliczania referencji `acquireInertLock` i stos aktywnych okien dialogowych (przeniesienie fokusu do pierwszego aktywnego elementu okna lub kontenera `tabIndex={-1}`, pętla `Tab`/`Shift+Tab`, przywrócenie fokusu na element wywołujący po zamknięciu, obsługa zagnieżdżonych modali bez przedwczesnego zdejmowania `inert`).
- **Komponenty dialogowe (wszystkie 13 okien `role="dialog"`):** `ConfirmModal.tsx`, `ExportCoordinatorModal.tsx`, `CoordinatorDiffModal.tsx`, `ExportSupervisionModal.tsx`, `SupervisionDiffModal.tsx`, `ConclusionPickerModal.tsx`, `TemplatePickerModal.tsx`, `SaveTemplateModal.tsx`, `NewYearRolloverModal.tsx`, `SharePhrasesModal.tsx`, `PWAInstallButton.tsx` (okno instrukcji iOS z portalem do `document.body`), `TermsOnboardingModal.tsx` oraz okno kolizji nazw w `src/App.tsx` (również z zachowaniem bezpiecznego renderowania w portalach w modalach zagnieżdżonych).
- **Testy:** `src/components/__tests__/uiFlow.test.tsx` (testy fokusu, `Tab`/`Shift+Tab`, `Escape`, `inert` i powrotu fokusu dla `ConfirmModal` i `ExportCoordinatorModal`).

### 3. Powiązanie etykiet formularzy z kontrolkami `<label htmlFor>` / `aria-label` (`U-03`)
- **`src/components/forms/ProfileComboInput.tsx`:** Dodano opcjonalne właściwości `id` i `ariaLabel` kierowane bezpośrednio na `<input role="combobox">` oraz ustawiono `ProfileComboInput.displayName = 'ProfileComboInput'`.
- **`src/components/forms/FormPrimitives.tsx`:** Rozszerzono komponent `Field` o automatyczne wykrywanie pojedynczej kontrolki potomnej (`input`, `select`, `textarea`, `ProfileComboInput` — także w pojedynczym kontenerze `div`/`span`/`Fragment`) i wstrzykiwanie spójnego `id` z `useId()` do `<label htmlFor>`, z zachowaniem jawnego `htmlFor` lub istniejącego `id` oraz bezpiecznym trybem grupy (`role="group"` + `aria-labelledby`) przy braku kontrolki lub wielu elementach.
- **Pozostałe widoki i formularze:** Dodano powiązania `<label htmlFor>`, `aria-label` i semantyczne nagłówki grup m.in. w `ProfileView.tsx`, `WnioskiDatabaseView.tsx`, `EfektyNauczaniaForm.tsx`, `KartaInformacyjnaForm.tsx`, `ExportCoordinatorModal.tsx`, `ExportSupervisionModal.tsx`, `NewYearRolloverModal.tsx`, `ConclusionPickerModal.tsx`, `TemplatePickerModal.tsx`, `DirectorSupervisionView.tsx` i `BackupJsonView.tsx`.
- **Testy:** `src/components/__tests__/uiFlow.test.tsx`.

### 4. Komunikat RODO przy eksporcie paczki do koordynatora (`U-05b`)
- **`src/components/ExportCoordinatorModal.tsx`:** Zastąpiono sugestię przesyłania paczki JSON „pocztą e-mail” ostrzeżeniem `Uwaga RODO:` wskazującym na konieczność przekazania pliku wyłącznie kanałem zatwierdzonym przez szkołę oraz na brak automatycznego szyfrowania pliku JSON.
- **Testy:** Zaktualizowano asercję w `src/components/__tests__/uiFlow.test.tsx`.

### 5. Kompletne noty licencyjne komponentów zewnętrznych (`U-04`)
- **`scripts/generate-third-party-notices.mjs` i `package.json`:** Utworzono deterministyczny skrypt (wyłącznie wbudowane moduły Node) czytający `package-lock.json` dla wszystkich zależności produkcyjnych (`!dev`) oraz dołączonych w budowaniu paczek `@fontsource/*`, wraz z pełną obsługą wskaźników `SEE LICENSE IN ...` (m.in. `rgbcolor` → `FEEL-FREE.md`, `dompurify` → `LICENSE` + `LICENSE-MPL`). Dodano skrypt `"notices": "node scripts/generate-third-party-notices.mjs"` w `package.json` (bez podpinania pod `build`).
- **`public/THIRD_PARTY_NOTICES.txt`:** Wygenerowano na nowo kompletny dokument obejmujący wszystkie **31** pakietów produkcyjnych i fontów `@fontsource/*`. Zapisy `LICENSE.md` (§ 4 ust. 2) i `LegalDocumentsContent.tsx` („m.in. ...”) zweryfikowano jako spójne i pozostawiono bez zmian.
- **Testy:** `src/utils/__tests__/regression.test.ts` (weryfikacja zgodności wszystkich wpisów `Package: <nazwa>@<wersja>` z `package-lock.json`).

### 6. Trwałość danych przeglądarki — `navigator.storage.persist()` (`U-06`)
- **`src/utils/persistentStorage.ts`:** Utworzono pomocnik `getPersistentStorageStatus()` oraz `requestPersistentStorage()` zwracający `'persisted' | 'not_persisted' | 'unsupported'` bez rzucania wyjątków.
- **`src/App.tsx`:** Dodano jednorazowe wywołanie `requestPersistentStorage()` po akceptacji regulaminu oraz przy starcie aplikacji (gdy zgoda jest już udzielona), chronione flagą `persistentStorageRequestedRef`.
- **`src/components/BackupJsonView.tsx`:** Dodano niedrukowany (`no-print`) wskaźnik `Trwałość danych w przeglądarce: zabezpieczone / nie zagwarantowana / sprawdzanie…` wraz z przypomnieniem o regularnym pobieraniu kopii JSON/ZIP i instalacji na ekranie głównym na iPhonie/iPadzie.
- **Testy:** `src/utils/__tests__/regression.test.ts`, `src/components/__tests__/uiFlow.test.tsx`.

### 7. Usunięcie roboczych promptów z katalogu publikowanego `public/` (`U-07`)
- **Przeniesienie i porządki:** Przeniesiono plik `public/assets/aistudio/PROMPT_NAPRAWCZY_E-SPRAWOZDANIA_1.8.8_4307947b.md` bez zmian treści do `docs/PROMPT_NAPRAWCZY_E-SPRAWOZDANIA_1.8.8.md` oraz usunięto cały katalog `public/assets/` (w tym roboczy plik załącznika sesji `PROMPT_NAPRAWCZY_E-SPRAWOZDANIA_1.8.11_bd144065.md`, aby żaden plik roboczy `*.md` nie trafiał do `dist/`). Historyczne wpisy w raportach `docs/RAPORT_NAPRAWCZY_1.7.1.md`, `docs/RAPORT_AUDYTU_I_NAPRAW_1.8.3.md` i `CHANGELOG.md` pozostawiono nienaruszone jako zapis historyczny.
- **Testy:** `src/utils/__tests__/regression.test.ts` (rekurencyjne sprawdzenie braku `*.md` w `public/`).

### 8. Dokumenty prawne: literówka, paczki koordynatora i zapisy techniczne (`U-09`, `U-05a`, `U-05c`)
- **`src/components/legal/LegalDocumentsContent.tsx` i `REGULAMIN.md`:**
  - Poprawiono literówkę `przedszola` → `przedszkola` (`U-09`).
  - Doprecyzowano § 5 ust. 1 i § 5 ust. 4 o paczki przekazywane do koordynatora (`Wyślij do koordynatora`) oraz o techniczny zapis znacznika akceptacji regulaminu w `localStorage` i tymczasowego identyfikatora karty `sessionStorage` do obsługi powrotu po aktualizacji PWA (`U-05a`, `U-05c`).
  - Dodano wpis pomocniczy w historii dokumentu: `doprecyzowanie treści 1.8.12: paczki koordynatora i techniczne zapisy localStorage/sessionStorage`.
  - Zachowano `LEGAL_DOCUMENTS_VERSION = '1.8.1'` oraz obecny zapis `TERMS_EFFECTIVE_DATE` („do uzupełnienia przez wydawcę (wymagane przed publikacją)”) — **punkt 8c pozostawiono do decyzji autora przed publikacją publiczną**.
- **Testy:** `src/utils/__tests__/regression.test.ts`.

### 9. Kontrast pustych komunikatów w wydrukach A4 (`U-10`)
- **`src/components/print/PrintDocumentRenderer.tsx` i `src/components/print/ClassCollectivePrintSheet.tsx`:** Zmieniono klasę w `EmptyLine` („Nie uzupełniono”) oraz w pustej ramce uwag dyrektora („Brak dodatkowych uwag dyrektora.”) z `text-slate-400 italic` na `text-slate-600 italic` dla wyraźnie wyższego kontrastu na wydruku i w PDF. Zweryfikowano także dwa bezpośrednie użycia `'Nie uzupełniono'` w `PrintDocumentRenderer.tsx` (wiersze 307 i 315) — używają one już standardowego ciemnego tekstu sekcji.
- **Testy:** `src/utils/__tests__/regression.test.ts`.

### 10. Niedrukowana podpowiedź minimalizacji danych uczniów (`U-11`)
- **`src/components/forms/FormPrimitives.tsx`:** Wyeksportowano komponent `DataMinimizationHint` (`className="no-print ..."`), wyświetlający tekst zgodny z Regulaminem § 5.3.
- **Formularze:** Osadzono `<DataMinimizationHint />` na górze formularzy zawierających dane uczniów: `OpiniaFunkcjonowaniaUczniaForm.tsx`, `UzasadnienieNdstForm.tsx`, `UzasadnienieNieklasyfikowaniaForm.tsx` oraz `PodsumowanieSpecjalistyForm.tsx`.
- **Testy:** `src/components/__tests__/uiFlow.test.tsx` (obecność komunikatu `.no-print` we wszystkich 4 formularzach oraz jego brak w `PrintDocumentRenderer`).

### 11. Eliminacja duplikatu `html2canvas` z paczki produkcyjnej (`U-08`)
- **`vite.config.ts`:** Dodano `resolve.alias: { html2canvas: 'html2canvas-pro' }`.
- **Wynik budowania przed / po:**
  - Przed (`1.8.11`): `78 entries (3226.34 KiB)` — osobne chunki `html2canvas-Bw0OShmD.js` (`199,40 kB`) oraz `html2canvas-pro.esm-CdAm0fQ_.js` (`280,12 kB`).
  - Po (`1.8.12`): `76 entries (3030.95 KiB)` bezpośrednio po zmianie (zysk **195,39 KiB**; po dopisaniu historii zmian `1.8.12`: `76 entries (3033.12 KiB)`) — wyłącznie `html2canvas-pro.esm-CdAm0fQ_.js` (`280,12 kB`) bez zduplikowanej biblioteki.
  - Testy `src/utils/__tests__/pdfExport.test.ts` (9/9) przeszły bez błędów; `public/THIRD_PARTY_NOTICES.txt` nadal dokumentuje wszystkie zależności produkcyjne z `package-lock.json`.

---

## Pozostałe uwagi dla autora przed publikacją publiczną
- **Data wejścia w życie dokumentów prawnych (`8c`):** Stała `TERMS_EFFECTIVE_DATE` w `src/components/legal/LegalDocumentsContent.tsx` oraz nagłówki `REGULAMIN.md` i `LICENSE.md` nadal zawierają placeholder *„do uzupełnienia przez wydawcę (wymagane przed publikacją)”* — przed szerszym udostępnieniem należy wpisać konkretną datę publikacji.
