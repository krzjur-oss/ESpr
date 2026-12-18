# Historia zmian (Changelog) — E-Sprawozdania

Wszystkie istotne zmiany w programie **E-Sprawozdania — Kreator Sprawozdań Szkolnych** są dokumentowane poniżej oraz w zakładce **O programie → Historia zmian** w samej aplikacji.

---

## [1.8.14] — grudzień 2026

**Wbudowane centrum instrukcji obsługi (Nauczyciel, Koordynator, Nadzór dyrektora)**

Dodano interaktywną i drukowalną (A4 / PDF) instrukcję obsługi obejmującą pełny obieg dokumentów w placówce dla trzech ról szkolnych wraz ze skrótami kontekstowymi w odpowiednich modułach aplikacji.

- **Zakładka `O programie → Instrukcja` i przełącznik ról:** Dodano komponent `InstructionGuideView` (`src/components/InstructionGuideView.tsx`) oraz dane instrukcji (`src/data/instructions.ts`) z przełącznikiem ról (**Nauczyciel**, **Koordynator**, **Nadzór dyrektora**), opisem pełnego obiegu pracy (od `Profilu` i 8 typów kart przez wysyłkę i odbiór paczek `.json` oraz rozwiązywanie różnic po `Nadzór dyrektora`, kopie `.json`/`.zip`, minimalizację danych RODO i aktualizacje PWA), mapą przekazywania paczek między rolami, porównaniem **Pobierz PDF** vs **Drukuj** oraz FAQ.
- **Skróty kontekstowe w modułach:** Dodano przyciski otwierające właściwą rolę instrukcji bezpośrednio w `DocumentSidebar` (**Instrukcja obsługi** → Nauczyciel), w `ZbiorczeEfektyForm` przy ramce *Karty przedmiotowe otrzymane od nauczycieli* (**Instrukcja koordynatora** → Koordynator), w `DirectorSupervisionView` (**Instrukcja nadzoru** → Nadzór dyrektora) oraz w stopce aplikacji i sekcji `Informacje o programie`.
- **Podgląd A4, wydruk dla rady pedagogicznej i eksport PDF:** Dodano szablon `InstructionPrintSheet` (`src/components/print/InstructionPrintSheet.tsx`) korzystający z `PaginatedA4Document` (marginesy `20 mm`, ochrona spójników `polishTypography.ts`, numeracja `str. X z Y` osobno dla każdej roli), umożliwiający podgląd, druk systemowy oraz bezpośredni zapis pliku PDF zarówno dla wybranej roli, jak i dla kompletu 3 ról.

---

## [1.8.13] — grudzień 2026

**Rzeczywisty podział stron A4 z numeracją, marginesy 20 mm oraz ochrona spójników**

Wdrożono fizyczną paginację arkuszy A4 (z numeracją stron w stopce każdego dokumentu), symetryczne marginesy urzędowe `20 mm` po lewej i prawej stronie oraz ochronę polskich spójników jednoliterowych przed pozostawaniem na końcu wiersza.

- **Rzeczywisty podział stron A4 i stopka numeracji:** Dodano komponent `PaginatedA4Document` (`src/components/print/PaginatedA4Document.tsx`) oraz silnik pomiarowy `src/utils/a4Pagination.ts`, dzielący każdy dokument na osobne arkusze A4 z odstępem między stronami w Podglądzie na żywo, Podglądzie A4 (Kreator i Nadzór dyrektora), bezpośrednim eksporcie PDF oraz druku systemowym (`@media print`). Nagłówki tabel powtarzają się na kolejnych stronach, długie akapity dzielą się na granicach zdań, a wyśrodkowana stopka dolna wyświetla numerację `str. X z Y` osobno dla każdego dokumentu (również `str. 1 z 1`).
- **Równe marginesy `20 mm` i brak przycinania podglądu:** Ujednolicono padding arkuszy `.a4-sheet` / `.a4-page` w `src/index.css` oraz w klonach offscreen eksportu PDF (`src/utils/pdfExport.ts`) do `14mm 20mm 11mm 20mm`, zablokowano szerokość renderowania `html2canvas` do `offsetWidth` (`width` / `windowWidth`) oraz poprawiono przewijanie powiększonego podglądu w `ScaledA4PreviewStack.tsx`.
- **Ochrona spójników jednoliterowych (`a, i, o, u, w, z`):** Dodano moduł `src/utils/polishTypography.ts` (`bindPolishOrphans` oraz `formatPolishReactNode`), automatycznie wiążący twardą spacją (`\u00A0`) jednoliterowe spójniki i przyimki w wydrukach A4, paginacji, stopkach stron, etykietach formularzy (`FormPrimitives.tsx`, `UzasadnienieNieklasyfikowaniaForm.tsx`, `ZbiorczeEfektyForm.tsx`) oraz widokach Nadzoru dyrektora (`DirectorSupervisionView.tsx`), bez zmiany wartości wpisywanych w polach tekstowych.
- **Zawijanie tekstu i symetria interfejsu:** Zastąpiono długie niełamliwe ciągi kropek w `PrintDocumentRenderer.tsx` liniami kropkowanymi i łamliwymi segmentami (`<wbr />`), wymuszono bezpieczne zawijanie długich wyrazów (`overflow-wrap: anywhere`), wyrównano paddingi i obramowania w `App.tsx` oraz `DirectorSupervisionView.tsx` i rozszerzono testy Vitest (`polishTypography.test.ts`, `a4Pagination.test.ts`, `pdfExport.test.ts`, `regression.test.ts`, `uiFlow.test.tsx`) do **137 scenariuszy** w 9 plikach testowych.

---

## [1.8.12] — grudzień 2026

**Poprawki audytowe: kolejność paczek koordynatora, dostępność (WCAG), RODO i optymalizacja PWA**

Wdrożono poprawki wykryte podczas audytu wersji `1.8.11` (szczegóły w [`docs/RAPORT_NAPRAWCZY_1.8.12.md`](./docs/RAPORT_NAPRAWCZY_1.8.12.md)).

- **Paczki koordynatora (`U-01`):** Zapewniono deterministyczne sortowanie wczytywanych paczek według czasu eksportu w `classifyCoordinatorCardBatch` (`src/utils/coordinatorSync.ts`) oraz wyświetlanie liczby pominiętych starszych wersji kart z partii w `CoordinatorDiffModal.tsx` i `ZbiorczeEfektyForm.tsx`.
- **Dostępność WCAG (`U-02`, `U-03`, `U-10`):** Dodano hook `useDialogFocus` (`src/hooks/useDialogFocus.ts`) z pułapką `Tab`/`Shift+Tab`, przywracaniem fokusu oraz ref-counted atrybutem `inert` na tle we wszystkich oknach dialogowych i dialogu kolizji w `App.tsx`, automatyczne powiązanie `<label htmlFor>` w `Field` (`FormPrimitives.tsx`) i `ProfileComboInput.tsx` oraz poprawiono kontrast komunikatów pustych pól na wydrukach A4 (`text-slate-600`).
- **RODO, prywatność i trwałość danych (`U-05a`, `U-05b`, `U-05c`, `U-06`, `U-09`, `U-11`):** Zaktualizowano ostrzeżenie RODO w `ExportCoordinatorModal.tsx`, dodano niedrukowaną podpowiedź minimalizacji danych (`DataMinimizationHint`) w 4 formularzach z danymi uczniów, doprecyzowano `REGULAMIN.md` i `LegalDocumentsContent.tsx` (paczki koordynatora, `localStorage`/`sessionStorage`, poprawa literówki „przedszkola”) oraz wdrożono `src/utils/persistentStorage.ts` (`navigator.storage.persist()`) i wskaźnik trwałości danych w `BackupJsonView.tsx`.
- **Licencje, czystość `public/` i paczka PWA (`U-04`, `U-07`, `U-08`):** Dodano skrypt `scripts/generate-third-party-notices.mjs` (`npm run notices`) i wygenerowano kompletny `public/THIRD_PARTY_NOTICES.txt` (31 pakietów), przeniesiono prompt `1.8.8` do `docs/` i usunięto robocze pliki Markdown z `public/assets/`, dodano alias `html2canvas -> html2canvas-pro` w `vite.config.ts` (zmniejszenie precache Workbox z 78 do 76 zasobów) oraz rozszerzono zestaw testów Vitest i `jsdom` do **124 scenariuszy** w 7 plikach testowych.

---

## [1.8.11] — grudzień 2026

**Wysyłanie sprawozdań przedmiotowych od nauczycieli do koordynatora**

Dodano obieg przekazywania kart efektów nauczania od nauczycieli do koordynatora zespołu w trybie offline (paczka JSON) z importem, podglądem różnic i agregacją bezpośrednio w formularzu `Zbiorcze sprawozdanie koordynatora`.

- **Eksport nauczyciela dla koordynatora:** Dodano funkcję `buildCoordinatorPackagePayload` / `exportCoordinatorPackageAsJson` w `src/utils/coordinatorSync.ts`, przycisk **„Wyślij do koordynatora”** w `src/components/DocumentSidebar.tsx` oraz okno `src/components/ExportCoordinatorModal.tsx` z wyborem przedmiotu, semestru, roku szkolnego i listy kart efektów nauczania.
- **Odbiór i porównywanie kart u koordynatora:** Rozszerzono `ZbiorczeEfektyDoc` o `receivedSubjectCards`, dodano sekcję **„Karty przedmiotowe otrzymane od nauczycieli”** w `src/components/forms/ZbiorczeEfektyForm.tsx` (wieloplikowy import JSON z walidacją i obsługą awaryjną paczek nadzoru, podgląd szczegółów karty, usuwanie, przełącznik łączenia z własnymi kartami sesji) oraz modal porównywania zmian `src/components/CoordinatorDiffModal.tsx` wykrywający poprawione karty wysłane ponownie przez tego samego nauczyciela.
- **Walidacja, agregacja i testy:** Rozszerzono `validateAndParseCoordinatorPackageJson` i sanitizację `receivedSubjectCards` w `src/utils/storage.ts`, łączną agregację bez duplikatów w `src/utils/documentFactory.ts`, obsługę różnic w `src/utils/supervision.ts` oraz rozbudowano testy Vitest i `jsdom` do **111 scenariuszy** w 7 plikach testowych.

---

## [1.8.10] — grudzień 2026

**Nowy wzór dokumentu: Opinia o funkcjonowaniu ucznia w szkole**

Rozszerzono Kreator do 8 typów dokumentów szkolnych o formularz oraz wydruk A4/PDF opinii o funkcjonowaniu ucznia w szkole.

- **Nowy typ dokumentu (`opinia_funkcjonowania_ucznia`):** Dodano definicję typu w `src/types/reports.ts`, obsługę fabryki, czyszczenia treści i przenoszenia na nowy rok w `src/utils/documentFactory.ts`, sortowanie alfabetyczne według klas w `src/utils/classSorting.ts` oraz pozycję w menu tworzenia dokumentów w `src/components/DocumentSidebar.tsx`.
- **Formularz i wydruk A4/PDF:** Zbudowano `src/components/forms/OpiniaFunkcjonowaniaUczniaForm.tsx` oraz szablon wydruku `OpiniaFunkcjonowaniaUczniaPrint` w `src/components/print/PrintDocumentRenderer.tsx`, odwzorowujące nagłówek dokumentu (miejscowość/data, pieczęć placówki, potwierdzenie odbioru kopii), dane ucznia i cel opinii (pkt 1), podstawę opracowania z oznaczeniem WOPFU / okresowej oceny funkcjonowania (pkt 2), obszary aktywności i uczestnictwa `a)`–`g)` (pkt 3), podjęte działania i efekty wsparcia (pkt 4), wnioski z obsługą Bazy wniosków (pkt 5) oraz podpisy.
- **Zapis, walidacja i nadzór:** Rozszerzono walidację oraz sanitizację w `src/utils/storage.ts`, porównywanie i podsumowania zmian w `src/utils/supervision.ts` oraz opis w `src/components/AboutView.tsx`.
- **Testy automatyczne:** Rozbudowano zestaw testów Vitest i `jsdom` do **104 scenariuszy** w 7 plikach testowych.

---

## [1.8.9] — grudzień 2026

**Nowy wzór dokumentu: Protokół z posiedzenia Rady Pedagogicznej**

Rozszerzono Kreator do 7 typów dokumentów szkolnych o formularz oraz wydruk A4/PDF protokołu z posiedzenia Rady Pedagogicznej.

- **Nowy typ dokumentu (`protokol_rady_pedagogicznej`):** Dodano definicję typu w `src/types/reports.ts`, generowanie i czyszczenie w `src/utils/documentFactory.ts` (w tym przenoszenie na nowy rok szkolny oraz funkcję „Wyczyść kartę”) oraz opcję tworzenia dokumentu w `src/components/DocumentSidebar.tsx`.
- **Formularz i wydruk A4/PDF:** Zbudowano `src/components/forms/ProtokolRadyPedagogicznejForm.tsx` oraz szablon wydruku `ProtokolRadyPedagogicznejPrint` w `src/components/print/PrintDocumentRenderer.tsx`, odwzorowujące numer protokołu, dane organizacyjne (pkt 1–3), obecność i kworum (pkt 4), dynamiczny porządek obrad i przebieg `Ad 1.`–`Ad N.` wraz z uchwałami i wynikami głosowań (pkt 5–6), listę załączników (pkt 7) oraz podpisy Przewodniczącego Rady Pedagogicznej i Protokolanta.
- **Zapis, walidacja i nadzór:** Rozszerzono walidację oraz sanitizację w `src/utils/storage.ts`, sortowanie bezklasowe w `src/utils/classSorting.ts`, obsługę zmian w `src/utils/supervision.ts` i opis w `src/components/AboutView.tsx`.
- **Testy automatyczne:** Rozbudowano zestaw testów Vitest i `jsdom` do **100 scenariuszy** w 7 plikach testowych.

---

## [1.8.8] — grudzień 2026

**Poprawki po audycie: PDF, formularze, Nadzór dyrektora, PWA i dostępność**

Usunięto błędy wykryte podczas audytu aplikacji, obejmujące eksport bardzo długich dokumentów PDF, logikę formularzy i wydruków, kompletność i porównywanie w Nadzorze dyrektora, przeładowanie po aktualizacji PWA oraz dostępność okien dialogowych i pól.

- **PDF i dopasowanie programów:** Naprawiono `computeSafeCanvasScale` w `src/utils/pdfExport.ts` (zmniejszanie skali `< 1` dla bardzo długich arkuszy do minimum `0.25`) oraz zastąpiono regex w `extractGradeNumber` w `src/utils/documentFactory.ts` wywołaniem `parseClassSortKey` (obsługa klas rzymskich I–XII bez fałszywego dopasowania słowa „Integracyjna”).
- **Formularze i wydruki:** Poprawiono `clearDocumentFields` (zachowuje tożsamość i nagłówek karty przy czyszczeniu treści), `App.tsx` (odczyt aktualnego profilu przy czyszczeniu karty), `cloneDocumentsForNewSchoolYear` (`individualPathNotApplicable = true` oraz dopasowanie okresu i tytułów NKL/NDST), `PrintDocumentRenderer.tsx` / `UzasadnienieNieklasyfikowaniaForm.tsx` (oczyszczanie zduplikowanego `%` oraz ukrywanie szczegółów niezaznaczonych działań NDST) i `TemplatePickerModal.tsx` (zachowanie wyszukiwania i filtrowania po usunięciu szablonu).
- **Nadzór dyrektora i porównywanie zmian:** Dodano `inferKartaInformacyjnaSemester` w `src/utils/supervision.ts` (filtrowanie Kart informacyjnych po dacie okresu z zachowaniem całorocznych i niejednoznacznych), reset aktywnej klasy po zmianie filtrów, rozróżnianie kart specjalisty w `semanticDocSignature` po `studentInfo`, pełniejsze porównywanie pól i wierszy w `compareDocumentFields` oraz parytet danych pomiędzy `DirectorSupervisionView.tsx` i `ClassCollectivePrintSheet.tsx`.
- **Aktualizacje PWA i dostępność:** Dodano nasłuchiwanie `controllerchange` z przeładowaniem w gałęzi awaryjnej `applyPwaUpdate()` w `src/utils/pwaUpdate.ts`, obsługę klawisza `Escape` i atrybuty dialogowe ARIA w oknach modalnych oraz powiązanie `<label htmlFor>` z `<textarea id>` przez `useId()` w `FormPrimitives.tsx`.
- **Testy automatyczne:** Rozbudowano zestaw testów Vitest i `jsdom` do **93 scenariuszy** w 7 plikach testowych.

---

## [1.8.7] — grudzień 2026

**Alfabetyczne sortowanie klas (cyfry arabskie i rzymskie) w całym programie**

Ujednolicono naturalne i alfabetyczne sortowanie klas z obsługą liczb arabskich (`1A`, `2A`, `10A`) oraz cyfr rzymskich (`I`–`XII`, np. `II A` przed `IV A`) we wszystkich zestawieniach, sprawozdaniach do dyrektora, wydrukach PDF, eksporcie oraz Profilu nauczyciela.

- Dodano moduł `src/utils/classSorting.ts` (`compareClassNames`, `sortClassNames`, `sortDocumentsByClass`) z obsługą prefiksów („kl.”, „klasa”), liczb arabskich, cyfr rzymskich `I`–`XII` oraz polskim sortowaniem oddziałów, przy bezpiecznym pomijaniu zwykłych słów (np. „Integracyjna”) i przesuwaniu kart bez klasy na koniec.
- Zaktualizowano `src/utils/supervision.ts`, dzięki czemu raporty zbiorcze i wydruki PDF w **Nadzorze dyrektora** sortują klasy z uwzględnieniem cyfr rzymskich i arabskich.
- W **Sprawozdaniu zbiorczym koordynatora** (`src/utils/documentFactory.ts` oraz `ZbiorczeEfektyPrint` w `src/components/print/PrintDocumentRenderer.tsx`) uporządkowano wiersze tabeli oraz scalone etykiety `Kl. ...:` w pkt 03–04 zarówno w funkcji **„Zaczytaj z kart”**, jak i bezpośrednio na podglądzie A4, wydruku oraz w eksporcie PDF.
- W **Kreatorze** (`src/App.tsx` i `src/components/DocumentSidebar.tsx`) posortowano komplet dokumentów do wydruku i PDF według klas (najpierw karty z klasą, potem bez klasy) oraz dodano w panelu bocznym sortowanie **„Klasa A–Z”**; uporządkowano też listę kart w oknie eksportu do dyrektora (`src/components/ExportSupervisionModal.tsx`) oraz listę klas i podpowiedzi w **Profilu nauczyciela** (`src/components/ProfileView.tsx`, `src/components/forms/ProfileComboInput.tsx`).
- Rozbudowano testy jednostkowe i komponentów UI w `jsdom` (łącznie **85 testów** w 7 plikach testowych Vitest).

---

## [1.8.6] — grudzień 2026

**Ręczne sprawdzanie aktualizacji w „O programie” i komunikat po aktualizacji**

Rozbudowano obsługę aktualizacji aplikacji PWA o przycisk „Sprawdź aktualizacje” w zakładce „O programie”, zachowanie możliwości instalacji po odłożeniu górnego banera oraz powiadomienie po aktualizacji z linkiem do Historii zmian.

- W `src/components/AboutView.tsx` (sekcja **Informacje o programie**) dodano panel **„Aktualizacje aplikacji”** z przyciskiem **„Sprawdź aktualizacje”**, prezentującym aktualny stan Service Workera (`available`, `up_to_date`, `offline`, `unavailable`, `error`).
- Rozdzielono stan widoczności górnego banera od obecności oczekującej aktualizacji w `src/utils/pwaUpdate.ts` (`promptVisible` vs `hasPendingUpdate`), dzięki czemu kliknięcie **„Później”** ukrywa górny baner, ale pozostawia aktywny przycisk **„Zaktualizuj teraz”** w zakładce **O programie** z zachowaniem blokad bezpieczeństwa (`pwaUpdateBlockReason`).
- Dodano jednorazowy komunikat po aktualizacji w `src/App.tsx` z przyciskiem **„Zobacz historię zmian”** (kierującym bezpośrednio do sekcji *Historia zmian* i utrwalającym potwierdzoną wersję w `localStorage`), z pominięciem etapu przed akceptacją regulaminu oraz pierwszego uruchomienia.
- Przechwycono referencję `ServiceWorkerRegistration` w `src/main.tsx` (`onRegisteredSW`), utrzymując sprawdzanie aktualizacji wyłącznie przy otwarciu aplikacji i ręcznie na żądanie użytkownika, oraz rozszerzono testy Vitest i `jsdom` do **83 scenariuszy**.

---

## [1.8.5] — grudzień 2026

**Scalanie powtarzających się wpisów w sprawozdaniu zbiorczym i wyszukiwanie po treści**

Dodano automatyczne scalanie powtarzających się punktów z kilku klas przy zaczytywaniu sprawozdań zbiorczych (pkt 03 i 04) oraz wyszukiwanie własnych wniosków i szablonów wyłącznie po treści w Bazie wniosków.

- W sprawozdaniu zbiorczym koordynatora (tryb edukacji wczesnoszkolnej I–III oraz zespołów przedmiotowych) funkcja **„Zaczytaj z kart”** (`aggregateIntoCoordinatorDocWithStats` w `src/utils/documentFactory.ts` i `src/components/forms/ZbiorczeEfektyForm.tsx`) automatycznie scala powtarzające się wpisy z wielu klas w punktach **03** i **04**, łącząc nazwy klas (np. `Kl. 1A, 1B: ...` oraz `• Kl. 1A, 1B: ...` w polu wniosków do dalszej pracy).
- Deduplikacja analizuje treść punkt po punkcie (linia po linii) z ignorowaniem nadmiarowych spacji, znaków wypunktowania (`•`, `-`, `–`, `—`, `*`) oraz wielkości liter, usuwa powtórzenia tej samej klasy i wyświetla dyskretne podsumowanie liczby zaczytanych kart oraz scalonych powtórzeń.
- W `src/components/WnioskiDatabaseView.tsx` dodano dedykowane pole wyszukiwania filtrujące jednocześnie własne wnioski oraz szablony własne wyłącznie po treści (z podświetlaniem trafień, ignorowaniem polskich znaków, filtrem **Wszystkie / Wnioski / Szablony** oraz bezpośrednimi akcjami wstawiania, kopiowania, edycji i usuwania), a w zakładce **Szablony własne** dodano przełącznik **„Nazwa i treść” / „Tylko treść”**.
- Rozbudowano testy jednostkowe oraz komponentów UI w `jsdom` (łącznie **79 testów** w 7 plikach testowych Vitest).

---

## [1.8.4] — listopad 2026

**Poprawa oceny rozmiaru eksportu ZIP, podział kodu (lazy loading) i porządki dokumentacji**

Naprawiono ocenę rozmiaru archiwów `.zip` względem limitów rozpakowanego importu (`25 MiB` / `60 MiB`), wprowadzono leniwe ładowanie panelu kopii zapasowej i okien dialogowych oraz zaktualizowano dokumentację, ścieżki ikon i testy UI.

- Poprawiono ocenę rozmiaru eksportu archiwum `.zip` (`evaluateZipBackupExport` w `src/utils/importLimits.ts` oraz `buildBackupZipPackage` / `buildBackupZipWithStats` w `src/utils/zipBackup.ts`), aby przekroczenie limitu importu i próg ostrzeżenia `80%` były wyliczane na podstawie rozmiaru pełnej kopii po rozpakowaniu (`25 MiB`) oraz sumy rozpakowanych wpisów (`60 MiB`), zamiast rozmiaru pliku skompresowanego.
- W `src/components/BackupJsonView.tsx` dodano obok rozmiaru pliku `.zip` informację o rozmiarze po rozpakowaniu oraz zaktualizowano komunikat ostrzegawczy po pobraniu, wskazujący na rozmiar po rozpakowaniu.
- Zastosowano leniwe ładowanie (`React.lazy` + `Suspense`) dla `BackupJsonView`, `SharePhrasesModal`, `ExportSupervisionModal` i `SupervisionDiffModal`, zmniejszając rozmiar głównego chunka aplikacji (z `1 061,71 kB` do ok. `965,60 kB`) przy zachowaniu buforowania offline Workbox.
- Zaktualizowano linki ikon w `index.html` na `%BASE_URL%`, dodano `cache: npm` w `.github/workflows/deploy.yml`, skorygowano odniesienia do plików prawnych w raporcie `1.8.3` i `REGULAMIN.md` oraz dodano testy jednostkowe dla oceny eksportu ZIP i testy komponentów UI w środowisku `jsdom` (`@testing-library/react`).

---

## [1.8.3] — listopad 2026

**Ochrona danych przy odzyskiwaniu IndexedDB, baner aktualizacji PWA oraz optymalizacja PDF i kopii**

Zabezpieczono odzyskiwanie zapisu przed nadpisaniem istniejących danych w IndexedDB, dodano kontrolowany przez użytkownika baner aktualizacji PWA, rozdzielono znacznik pełnej i częściowej kopii zapasowej oraz zoptymalizowano zużycie pamięci PDF i podgląd rozmiaru kopii.

- Zabezpieczono ponowną próbę zapisu do `IndexedDB` (`retryIndexedDbPersistence`) przed ślepym nadpisaniem istniejących w bazie danych po przejściowym błędzie odczytu — przy wykryciu zapisanych danych w bazie program przywraca stan z `IndexedDB` albo wymaga jawnego potwierdzenia z obowiązkowym pobraniem kopii JSON.
- Wprowadzono kontrolowany przez użytkownika baner aktualizacji PWA z blokadą lub odroczeniem podczas generowania PDF, w trybie awaryjnym RAM, przy konflikcie zapisu, przed akceptacją regulaminu oraz przy otwartych oknach dialogowych, wraz z oczekiwaniem na zakończenie zapisu przed przeładowaniem Service Workera.
- Rozdzielono śledzenie pełnych i częściowych (zawężonych do wybranego roku szkolnego lub bez baz dodatkowych) eksportów JSON/ZIP (`lastPartialBackupExportAt`), dzięki czemu eksport częściowy nie wycisza 14-dniowego przypomnienia o pełnej kopii zapasowej, oraz zoptymalizowano wyliczanie rozmiaru kopii w zakładce „Kopia JSON” z użyciem opóźnienia (debounce).
- Usunięto wyścig przy imporcie własnych wniosków i szablonów (aktualizator funkcyjny `setState`), dodano międzykartowe zwalnianie połączeń przed `deleteDatabase`, czytelny komunikat o kolejkowaniu usunięcia w przeglądarce oraz obowiązkową próbę pobrania kopii przed resetem w `ErrorBoundary`, zamykanie osieroconych połączeń po `onblocked`/`onerror` i ostrzeżenie przy braku zapisu zgody startowej (`persistedAnywhere === false`).
- W eksporcie PDF wprowadzono zwalnianie buforów `canvas` (`width = 0`), kompresję JPEG `0.92` z fallbackiem PNG, anulowanie pracy (`AbortSignal` + przycisk „Anuluj”) i limit `40` arkuszy na jedno uruchomienie, a we wszystkich nazwach plików eksportu zastosowano lokalną datę kalendarzową (`formatLocalDateTag`).
- Uporządkowano strukturę repozytorium (przeniesiono historyczne raporty do `docs/`, usunięto `public/assets/`, `docs/aistudio/`, `bun.lock`, nieużywany alias `@/*` oraz względne `og:image`/`twitter:image` przy braku publicznego adresu `VITE_SITE_URL`), udokumentowano ograniczenie `<meta>` CSP (`frame-ancestors`) i rozbudowano testy Vitest.

---

## [1.8.2] — listopad 2026

**Spójność akceptacji regulaminu, eksport zawężony do roku, bezpieczeństwo PDF/ZIP/nadzoru i CSP**

Naprawiono weryfikację wersji dokumentów prawnych przy starcie, dodano ostrzeżenia rozmiaru oraz eksport zawężony do wybranego roku szkolnego, zabezpieczono obsługę dużych i pustych arkuszy PDF, dodano nagłówek CSP oraz usunięto pliki robocze z katalogu publikowanego.

- Rozdzielono wersję aplikacji (`1.8.2`) od wersji dokumentów prawnych (`LEGAL_DOCUMENTS_VERSION = '1.8.1'`), usunięto automatyczne podstawianie `APP_VERSION` przy braku pola wersji zgody oraz ujednolicono porównywanie rekordów akceptacji w IndexedDB, `localStorage` i trybie pamięciowym.
- Dodano bieżące wyliczanie rozmiaru kopii JSON i `.zip` przed eksportem z wyraźnym ostrzeżeniem po przekroczeniu limitu importu (`25 MiB`) oraz funkcją zawężenia kopii do wybranego roku szkolnego (w tym opcjonalnym wyłączeniem baz dodatkowych) z zachowaniem zgodności formatu.
- W eksporcie PDF zapisywane są pominięte puste arkusze (wyświetlane jako ostrzeżenie, a przy pominięciu wszystkich kart — jako błąd), wprowadzono adaptacyjne skalowanie bardzo wysokich kart (limit wysokości i powierzchni płótna) oraz informację w zakładce „O programie” o obrazowym charakterze PDF względem druku tekstowego.
- Wzmocniono walidatory JSON (osobne `try/catch` dla `JSON.parse` i sanitizerów, odrzucanie nieobsługiwanych wersji `> 1`, zachowanie kompatybilności ze starszymi kopiami bez pola `app`, raportowanie obciętych pól `> 100 000` znaków), bezpieczne odtwarzanie w `ErrorBoundary` przy zablokowanej bazie przez inną kartę oraz sekwencyjny import paczek nadzoru z limitem partii i wyborem użytkownika przy kolizji samego imienia i nazwiska.
- Zoptymalizowano strumieniową dekompresję ZIP (`STREAM_CHUNK_BYTES = 65536` i `MessageChannel`), dodano politykę CSP, `<noscript>` oraz `og:image`/`twitter:image` w `index.html`, ustawiono `registerType: 'prompt'` z oczekiwaniem na zapis przed przeładowaniem SW, wygenerowano `THIRD_PARTY_NOTICES.txt`, przeniesiono pliki robocze poza katalog `public/` oraz rozszerzono zestaw testów Vitest do **58 scenariuszy**.

---

## [1.8.1] — 27.11.2026

**Zabezpieczenie importu JSON/ZIP, doprecyzowanie RODO i licencji WLDE oraz testy w CI**

Wprowadzono limity rozmiaru i strumieniową ochronę dekompresji ZIP przy imporcie, doprecyzowano dokumentację prawną, RODO i status pomocniczy dokumentów oraz włączono testy automatyczne do workflow wdrożeniowego.

- Wprowadzono wspólny limit rozmiaru importowanych plików (`25 MiB`) sprawdzany na `file.size` przed odczytem z dysku (`arrayBuffer()` / `text()`) oraz przed wywołaniem `JSON.parse()` we wszystkich parserach kopii, paczek nadzoru oraz wniosków i szablonów (wraz z instrukcją odzyskania większych archiwów).
- Zastąpiono synchroniczne rozpakowywanie archiwów `.zip` inspekcją katalogu centralnego i strumieniową dekompresją z limitami liczby wpisów (`2000`), rozmiaru pojedynczego pliku (`25 MiB`), łącznego rozmiaru (`60 MiB`), współczynnika kompresji (`200:1`) oraz odrzucaniem duplikatów nazw i niedozwolonych ścieżek.
- Doprecyzowano Regulamin i Politykę Prywatności (RODO, brak automatycznego szyfrowania IndexedDB/eksportów, rola hostingu i ostrzeżenie o danych szczególnych kategorii), dodano komunikat o pomocniczym statusie roboczych dokumentów oraz skorygowano nazwę i postanowienia ograniczonej licencji WLDE (wyjątki ustawowe art. 75 ust. 2–3 i art. 76 pr. aut., licencje zewnętrzne, zrewidowane klauzule odpowiedzialności i zmian regulaminu).
- Rozbudowano zestaw testów automatycznych Vitest do **47 scenariuszy** (w tym testy bezpieczeństwa importu JSON/ZIP, ochrony przed ZIP bombami i atomowości IndexedDB) oraz dodano krok `npm test` w `.github/workflows/deploy.yml` przed budowaniem wersji produkcyjnej.

---

## [1.8.0] — 26.11.2026

**Bezpośredni eksport PDF, archiwum ZIP, blokada kart oraz zgoda startowa**

Dodano bezpośrednie pobieranie plików PDF z paskiem postępu, pełne archiwa kopii zapasowej `.zip`, blokadę zatwierdzonych kart dokumentów, wskaźnik ostatniej modyfikacji oraz obowiązkową akceptację regulaminu przy pierwszym uruchomieniu.

- Wprowadzono obowiązkową akceptację Regulaminu, Polityki Prywatności (RODO), Licencji WLDE oraz noty o kopiach zapasowych przy pierwszym uruchomieniu programu (lub na pustej bazie), wraz z wyróżnioną ramką i automatycznymi przypomnieniami o kopii JSON/ZIP.
- Dodano eksport i import pełnego archiwum kopii zapasowej w formacie `.zip` w zakładce **„Kopia JSON”** (zawierającego pełną kopię do przywrócenia, profil, wszystkie karty dokumentów w osobnych plikach oraz bazy własnych wniosków, szablonów i paczek nadzoru).
- Zintegrowano bibliotekę `jsPDF` (wraz z `html2canvas-pro`) umożliwiającą bezpośrednie generowanie i pobieranie pojedynczych kart, kompletów sprawozdań oraz zbiorczych raportów klas w Nadzorze dyrektora jako pliki `.pdf`.
- Dodano widoczny pasek postępu (progress bar) i licznik przetwarzanych dokumentów podczas generowania plików PDF, z zachowaniem przycisku **„Drukuj”** jako alternatywy.
- Dodano wskaźnik **„Ostatnia modyfikacja”** (data i godzina) obok tytułu karty w widoku edycji dokumentów.
- Dodano funkcję blokady i archiwizacji pojedynczych kart dokumentów (**„Zablokuj (archiwum)” / „Odblokuj”**) w panelu bocznym oraz nagłówku formularza — chroniącą zatwierdzone lub archiwalne dokumenty przed przypadkową edycją, czyszczeniem, usunięciem, nadpisaniem z Profilu oraz wstawianiem wniosków i szablonów (przy duplikowaniu lub przenoszeniu na nowy rok kopie pozostają odblokowane).
- Rozbudowano zestaw testów automatycznych Vitest (40 testów) o weryfikację eksportu/importu archiwów `.zip`, generowania PDF, zgody startowej, przypomnień o kopiach oraz blokowania kart dokumentów.

---

## [1.7.1] — 25.11.2026

**Utwardzenie zapisu IndexedDB, walidacji kopii i pełny tryb offline**

Wprowadzono ochronę przed konfliktami zapisu między kartami, atomowy import danych, bezpieczną migrację starszego archiwum, lokalne fonty offline oraz zestaw testów automatycznych.

- Dodano transakcyjną kontrolę rewizji danych w IndexedDB oraz kolejkę serializującą zapisy, chroniącą przed nadpisaniem nowszych zmian z innej karty przeglądarki.
- Rozszerzono wskaźnik i komunikaty statusu zapisu (zapisywanie, zapisano, konflikt wersji z możliwością wczytania nowszych danych z bazy, błąd zapisu oraz tryb awaryjny w pamięci RAM z ponowną próbą zapisu i eksportem JSON).
- Uszczelniono walidację oraz atomowość importu pełnych kopii JSON, paczek nadzoru oraz paczek wniosków i szablonów (odrzucanie duplikatów identyfikatorów i nieprawidłowych struktur przed jakąkolwiek zmianą w bazie).
- Zabezpieczono migrację ze starszego zapisu `localStorage` oraz wydłużono bezpieczne zwalnianie adresów Blob przy pobieraniu plików JSON.
- Dołączono lokalnie używane kroje pisma (`Plus Jakarta Sans`, `Source Serif 4`, `JetBrains Mono`), eliminując zewnętrzne żądania do Google Fonts i zapewniając 100% niezależności offline PWA.
- Zaostrzono konfigurację TypeScript (`strict` oraz `noUncheckedIndexedAccess`) i dodano testy automatyczne Vitest + `fake-indexeddb`.

---

## [1.7] — 25.11.2026

**Nadzór dyrektora i zaawansowane wyszukiwanie wniosków**

- Dodano eksport podpisanej profilem nauczyciela paczki sprawozdań do nadzoru (z wyborem roku, semestru i kart).
- Dodano panel **„Nadzór dyrektora”** z wielokrotnym importem paczek nauczycieli, wykrywaniem poprawek oraz interaktywnym porównaniem zmian przed aktualizacją.
- Wprowadzono automatyczne budowanie i aktualizowanie jednego sprawozdania zbiorczego dla każdej klasy z gotowym wydrukiem A4.
- Rozbudowano wyszukiwanie w bazie wniosków oraz w oknie wstawiania wniosków o przeszukiwanie treści i tytułów, obsługę wielu słów, dokładnych fraz, ignorowanie polskich znaków oraz podświetlanie dopasowań.

---

## [1.6] — 25.11.2026

**Poziomy klas i numery zatwierdzenia podręczników w Profilu**

- Dodano pole „Poziom / klasy” (np. `1-4`, `5-8`, `4`, `5A`) oraz „Numer podręcznika / zatwierdzenia” przy stałych przypisaniach w Profilu, wraz z szybkim powielaniem wpisu dla kolejnych klas.
- Rozbudowano Kartę efektów nauczania oraz wydruk A4 o dedykowane pole i komórkę tabeli dla numeru podręcznika.
- Wprowadzono automatyczne dopasowywanie programu, tytułu oraz numeru podręcznika na podstawie zarówno wybranego przedmiotu, jak i klasy.

---

## [1.5] — 25.11.2026

**Nowe formularze NKL / NDST oraz Historia zmian**

- Dodano formularz i wydruk A4: „Uzasadnienie nieklasyfikowania ucznia z przedmiotu” (wariant za I półrocze oraz roczny).
- Dodano formularz i wydruk A4: „Uzasadnienie oceny niedostatecznej z przedmiotu” (za I półrocze / rocznej) z pełną listą obserwacji ucznia, podjętych działań nauczyciela, współpracy z rodzicami oraz planu pracy na kolejny okres.
- Dodano obsługę nowych załączników w archiwum lat szkolnych, przenoszeniu na nowy rok, szablonach własnych oraz kopii JSON.
- Dodano sekcję Historia zmian (Changelog) w zakładce „O programie”.

---

## [1.4] — 24.11.2026

**Sortowanie kart i bezpośredni wydruk kompletu z panelu bocznego**

- Dodano menu sortowania w panelu bocznym według daty utworzenia (Najnowsze / Najstarsze) oraz tytułu (A–Z).
- Dodano pola wyboru przy kartach w panelu bocznym oraz przycisk jednego kliknięcia do natychmiastowego wydruku lub eksportu przefiltrowanych albo zaznaczonych dokumentów z wybranego roku szkolnego.

---

## [1.3] — 24.11.2026

**Szablony własne fragmentów i wymiana baz JSON**

- Wprowadzono „Szablony własne” z opcją zapisania zaznaczonego fragmentu lub całej treści pola oraz szybkiego wstawiania do formularzy.
- Rozbudowano zakładkę „Wnioski i szablony” o pełne zarządzanie i edycję szablonów.
- Dodano niezależny eksport i import samych własnych wniosków oraz szablonów jako lekki plik JSON (z opcją scalania bez duplikatów lub zastąpienia).

---

## [1.2] — 24.11.2026

**Rozwijane podpowiedzi z Profilu oraz dokumentacja WLDE**

- Dodano rozwijane podpowiedzi z Profilu nauczyciela i archiwum (szkoła, przedmiot, klasa, program, podręcznik, rok, data) w polach kreatora.
- Dodano zakładkę „O programie, regulamin i licencja” z Regulaminem i Polityką Prywatności (RODO) oraz Wolną Licencją Domowo-Edukacyjną (WLDE).

---

## [1.1] — 24.11.2026

**Baza IndexedDB, archiwum lat szkolnych i stałe programy**

- Zmieniono silnik zapisu z `localStorage` na lokalną bazę `IndexedDB` z przyrostowym zapisem zmian i automatyczną migracją danych.
- Dodano filtrowanie i grupowanie archiwum dokumentów według lat szkolnych w panelu bocznym.
- Dodano stałe przypisanie numeru programu i tytułu podręcznika do przedmiotów w Profilu oraz kreator przenoszenia wybranych kart na nowy rok szkolny.

---

## [1.0] — 24.11.2026

**Pierwsze wydanie E-Sprawozdań (Offline-First PWA)**

- Udostępniono 4 główne formularze: Karta efektów nauczania, Zbiorcze sprawozdanie koordynatora (z automatycznym zliczaniem kart klasowych), Karta informacyjna nauczyciela oraz Podsumowania specjalistów.
- Dodano wbudowaną bazę wniosków do dalszej pracy, podgląd wydruku A4 na żywo, izolowane drukowanie PDF, eksport/import pełnej sesji JSON oraz wsparcie instalacji PWA offline.
