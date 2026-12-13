# Prompt naprawczy — E‑Sprawozdania 1.8.8

Pracuj bezpośrednio na istniejącym repozytorium E‑Sprawozdania. Wykonaj wyłącznie uzasadnione poprawki wskazane poniżej. **Nie przebudowuj aplikacji, nie zmieniaj jej architektury Local-First, nie przeprojektowuj interfejsu i nie usuwaj istniejących funkcji.** Zachowaj kompatybilność danych, istniejące formaty kopii JSON/ZIP, obsługę offline/PWA i dotychczasowe przepływy użytkownika.

## Zasady nadrzędne

1. Najpierw przeanalizuj aktualny stan repozytorium i potwierdź, czy opisane problemy nadal występują.
2. Nie wykonuj zmian „na zapas”, które nie wynikają z audytu.
3. Nie zmieniaj wyglądu ani treści formularzy poza przypadkami bezpośrednio wymaganymi do naprawy.
4. Nie usuwaj ani nie osłabiaj istniejących zabezpieczeń importu ZIP, JSON, IndexedDB, CSP, PWA i eksportu PDF.
5. Nie nadpisuj danych użytkownika, nie zmieniaj formatu istniejących kopii i nie wykonuj automatycznej migracji destrukcyjnej.
6. Każda zmiana musi mieć test regresyjny. Nie usuwaj ani nie osłabiaj istniejących testów.
7. Jeżeli repozytorium różni się od wersji 1.8.8 opisanej w raporcie, dostosuj zakres do rzeczywistego kodu i opisz rozbieżności zamiast mechanicznie stosować instrukcje.

## Zadanie 1 — aktualizacja fflate

W `package.json` i `package-lock.json` zaktualizuj `fflate` z `0.8.3` do co najmniej `0.8.4` (preferuj najnowszą stabilną wersję zgodną z aplikacją, o ile nie powoduje regresji).

Uzasadnienie: wersja 0.8.3 znajduje się w zakresie CVE-2026-142183 dotyczącego DoS w obsłudze ZIP64; poprawione wydanie wskazane w advisory to 0.8.4. Kod aplikacji używa klasy `Unzip`, własnej analizy katalogu centralnego i limitów, dlatego nie zakładaj bez weryfikacji, że ścieżka ataku jest identyczna z opisem CVE. Aktualizację wykonaj mimo to, aby nie pozostawiać w lockfile wersji objętej advisory.

Wymagania:
- odśwież lockfile standardowym narzędziem npm;
- sprawdź, czy API `Unzip`, `UnzipInflate`, `UnzipPassThrough` i używany sposób strumieniowego przetwarzania nadal działają;
- nie zastępuj strumieniowego importu funkcją `unzipSync`;
- zachowaj limity `MAX_IMPORT_FILE_BYTES`, `MAX_ZIP_ENTRIES`, `MAX_ZIP_ENTRY_BYTES`, `MAX_ZIP_TOTAL_BYTES` i `MAX_ZIP_COMPRESSION_RATIO`;
- zachowaj kontrole nazw ścieżek, duplikatów wpisów, błędnych nagłówków, ZIP64 i rozmiarów po dekompresji.

### Test regresyjny ZIP64

Dodaj testy dla archiwów ZIP64:
- poprawnego archiwum ZIP64 mieszczącego się w limitach;
- archiwum z deklarowaną liczbą wpisów przekraczającą `MAX_ZIP_ENTRIES`;
- archiwum z niespójnymi lub nieprawidłowymi polami ZIP64;
- archiwum, które próbuje wymusić nadmierną pracę parsera lub nadmierną alokację;
- potwierdzenia, że import kończy się kontrolowanym błędem, a interfejs nie zostaje zawieszony.

Nie dodawaj do repozytorium aktywnego złośliwego payloadu. Test może generować minimalne, syntetyczne nagłówki ZIP64 w kodzie testowym.

## Zadanie 2 — pełny audyt zależności w CI

Obecny workflow wykonuje `npm audit --omit=dev --audit-level=high`. Rozszerz kontrolę tak, aby obejmowała również zależności deweloperskie używane podczas budowania i testowania aplikacji.

Wymagania:
- dodaj pełny krok `npm audit --audit-level=high` albo osobny job audytujący całe drzewo zależności;
- nie usuwaj kontroli zależności produkcyjnych, jeśli jest używana jako osobny raport;
- nie maskuj błędów rejestru npm jako sukcesu;
- zachowaj blokowanie publikacji przy wykrytych podatnościach o ustalonym progu;
- nie używaj `npm audit fix --force` i nie wykonuj automatycznych aktualizacji major bez oceny kompatybilności;
- po aktualizacji lockfile sprawdź także zależności przechodnie.

## Zadanie 3 — testy pull requestów bez wdrażania kodu PR

Obecny `.github/workflows/deploy.yml` uruchamia się przy pushu na `main`/`master` i ręcznie, bez zdarzenia `pull_request`.

Dodaj bezpieczną weryfikację PR:
- dla pull requestów uruchamiaj instalację z lockfile, lint/typecheck, testy, build i audyt zależności;
- wdrażanie GitHub Pages ma pozostać możliwe wyłącznie dla zaufanego pushu do gałęzi publikacyjnej lub ręcznego uruchomienia z odpowiednimi uprawnieniami;
- nie uruchamiaj deploy dla kodu z PR;
- zachowaj minimalne uprawnienia `GITHUB_TOKEN`;
- nie dodawaj sekretów ani tokenów do procesu build;
- zachowaj obecny sposób ustalania `base` dla GitHub Pages.

Możesz utworzyć osobny workflow CI dla PR, jeśli będzie to czytelniejsze i bezpieczniejsze niż modyfikowanie obecnego workflow wdrożeniowego.

## Zadanie 4 — metadane dokumentów prawnych

Ujednolić nagłówki i metadane `LICENSE.md`, `REGULAMIN.md` i ewentualnie odnośne informacje w README.

Aktualny stan:
- aplikacja ma wersję `1.8.8`;
- `LICENSE.md` zawiera nagłówek aplikacji z wersją `1.8.2`;
- dokumenty prawne mają niezależną wersję `1.8.1`;
- daty wejścia w życie/ostatniej aktualizacji pozostają oznaczone jako „do uzupełnienia przez wydawcę”.

Wymagania:
- nie utożsamiaj wersji dokumentów prawnych z wersją aplikacji;
- zachowaj `LEGAL_DOCUMENTS_VERSION` w kodzie, chyba że po sprawdzeniu rzeczywistego stanu repozytorium istnieje konkretny powód do zmiany;
- popraw nieaktualny numer wersji aplikacji w nagłówku licencji lub zastąp go neutralnym zapisem „dotyczy aplikacji E‑Sprawozdania; wersja aplikacji wskazana w metadanych wydania”;
- pozostaw wersję dokumentów prawnych jako odrębne pole;
- nie wymyślaj daty wejścia w życie. Jeśli wydawca nie podał daty, pozostaw jawne pole do uzupełnienia, ale oznacz je jako wymagane przed publikacją;
- upewnij się, że opis akceptacji dokumentów w UI odpowiada faktycznej wartości wersji prawnej w kodzie;
- nie zmieniaj treści prawnej ani zakresu licencji bez wyraźnej potrzeby i uzasadnienia.

## Zadanie 5 — wersja Node.js

Dopasuj deklarację `engines.node` w `package.json` do rzeczywistych wymagań zainstalowanych zależności.

Aktualna deklaracja `>=22.0.0` jest niższa niż wymagania `jsdom@31.0.1` (`^22.22.2 || ^24.15.0 || >=26.0.0`) i `undici@8.14.0` (`>=22.19.0`).

Wymagania:
- ustaw minimalną wersję Node zgodną z całym aktualnym zestawem zależności (co najmniej `22.22.2`, jeżeli pozostają obecne wersje);
- ujednolić wersję Node w CI i README;
- nie obniżaj wymagań zależności przez ignorowanie ostrzeżeń `EBADENGINE`;
- jeżeli wybierzesz inne wersje zależności, ponownie sprawdź ich wymagania silnika.

## Zadanie 6 — kontrola końcowa i raport

Po wykonaniu zmian uruchom w czystym środowisku:

```bash
npm ci
npm audit --audit-level=high
npm run lint
npm test
npm run build
```

Następnie przeprowadź testy ręczne lub automatyczne:
- uruchomienie aplikacji po świeżej instalacji;
- migracja istniejącego stanu z `localStorage` do `IndexedDB`;
- zachowanie danych przy błędzie migracji;
- zapis i odczyt danych w IndexedDB;
- konflikt zapisu z dwóch kart;
- eksport/import JSON;
- eksport/import ZIP, w tym testy ZIP64;
- eksport PDF pojedynczej karty i zestawu kart;
- uruchomienie offline i aktualizacja PWA;
- akceptacja i ponowna akceptacja dokumentów prawnych po zmianie ich wersji.

Przygotuj końcowy raport Markdown zawierający:
1. listę zmienionych plików;
2. opis każdej poprawki i jej uzasadnienie;
3. dokładne wersje zaktualizowanych zależności;
4. wyniki każdego polecenia testowego (z kodem wyjścia);
5. wyniki testów ZIP64;
6. potwierdzenie, że format kopii i istniejące dane pozostały kompatybilne;
7. problemy, których nie udało się rozwiązać, wraz z przyczyną;
8. jednoznaczny werdykt, czy wydanie można publikować.

**Nie deklaruj testu jako zaliczonego, jeżeli nie został faktycznie uruchomiony. Nie ukrywaj ostrzeżeń ani błędów.** Jeżeli środowisko nie ma dostępu do npm lub GitHub Actions, wyraźnie oznacz te kontrole jako niewykonane.

## Kryteria akceptacji

- `fflate` nie pozostaje na wersji `0.8.3`;
- zachowane są własne limity i kontrole importu ZIP;
- testy ZIP64 wykrywają nieprawidłowe archiwa bez zawieszania aplikacji;
- CI audytuje zależności produkcyjne i deweloperskie;
- PR uruchamia testy, ale nie publikuje aplikacji;
- metadane prawne są spójne i nie zawierają błędnej wersji aplikacji;
- minimalna wersja Node odpowiada zależnościom;
- `npm ci`, audit, lint, testy i build mają rzeczywiste wyniki;
- nie zmieniono wyglądu aplikacji ani istniejących funkcjonalności poza koniecznymi poprawkami.

Wykonuj zadania etapami. Po każdym etapie sprawdź diff i testy. Na końcu pokaż podsumowanie zmian oraz pełny raport Markdown.
