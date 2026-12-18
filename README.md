# E-Sprawozdania — Kreator Sprawozdań Szkolnych (Local-First PWA)

**Aktualna wersja:** `1.8.14` (grudzień 2026) · [Historia zmian (`CHANGELOG.md`)](./CHANGELOG.md)

Aplikacja webowa w modelu Local-First PWA (działająca offline w przeglądarce po wczytaniu zasobów przez Service Worker) dla nauczycieli, wychowawców, specjalistów i dyrektorów szkół do tworzenia, archiwizowania, podglądu A4, bezpośredniego eksportu PDF oraz drukowania sprawozdań semestralnych i rocznych.

> **Status prawny dokumentów:** E‑Sprawozdania jest narzędziem pomocniczym do przygotowywania roboczych kart, zestawień i sprawozdań. Nie zastępuje dzienników, arkuszy ocen ani innej dokumentacji, której prowadzenie, treść, forma, podpisy i przechowywanie wynikają z przepisów prawa lub procedur placówki. Przed wykorzystaniem dokumentu należy zweryfikować jego zgodność z wymaganiami dyrektora i szkoły.

## Najważniejsze funkcje (v1.8.14)

- **8 typów roboczych dokumentów szkolnych:** Karta efektów nauczania (z eksportem paczek JSON dla koordynatora), Zbiorcze sprawozdanie koordynatora (klasy I–III i przedmiotowe z odbiorem kart od nauczycieli, porównywaniem poprawek, scalaniem powtarzających się wpisów w pkt 03–04 i porządkowaniem klas), Karta informacyjna nauczyciela, Podsumowanie efektów pracy specjalisty (6 ról), Uzasadnienie nieklasyfikowania (NKL), Uzasadnienie oceny niedostatecznej (NDST), Protokół z posiedzenia Rady Pedagogicznej oraz Opinia o funkcjonowaniu ucznia w szkole.
- **Wbudowane instrukcje obsługi (Nauczyciel, Koordynator, Nadzór dyrektora):** Zakładka **O programie → Instrukcja** oraz kontekstowe skróty w Kreatorze, Zbiorczym sprawozdaniu koordynatora i Nadzorze dyrektora z przełącznikiem ról, tabelą obiegu paczek `.json`, porównaniem `Pobierz PDF` vs `Drukuj`, podglądem A4 oraz wydrukiem lub zapisem PDF dla jednej roli albo kompletu 3 ról dla rady pedagogicznej.
- **Wyszukiwanie w bazie wniosków i szablonach własnych:** Własna baza wniosków i wielokrotnego użytku szablony z filtrowaniem wyłącznie po treści, podświetlaniem dopasowań i bezpośrednim wstawianiem do aktywnej karty.
- **Rzeczywista paginacja A4, marginesy 20 mm i bezpośredni eksport PDF:** Podgląd na żywo i podgląd A4 w postaci osobnych arkuszy A4 z wyśrodkowaną dolną numeracją stron (`str. X z Y`, liczoną od 1 dla każdego dokumentu), równymi lewym i prawym marginesem `20 mm` oraz ochroną jednoliterowych polskich spójników (`a, i, o, u, w, z`) twardą spacją w podglądach, druku systemowym i eksporcie `.pdf` (`jsPDF` + `html2canvas-pro`) z paskiem postępu, możliwością anulowania (limit 40 arkuszy na przebieg) i adaptacyjnym skalowaniem.
- **Kopia zapasowa JSON oraz archiwum `.zip` (limit importu 25 MiB):** Eksport pełnej kopii lub kopii zawężonej do wybranego roku szkolnego z opóźnionym (nieblokującym) podglądem rozmiaru, osobnym śledzeniem pełnych i częściowych eksportów oraz bezpiecznym przywracaniem ze strumieniową ochroną dekompresji.
- **Archiwum lat szkolnych i blokada kart:** Filtrowanie i sortowanie dokumentów (w tym **„Klasa A–Z”**), przenoszenie kart na nowy rok szkolny, wskaźnik ostatniej modyfikacji oraz blokada zatwierdzonych lub archiwalnych dokumentów (`Zablokuj (archiwum)`).
- **Nadzór dyrektora:** Eksport podpisanych paczek sprawozdań (z uporządkowaną listą kart według klas), porównywanie zmian wersji oraz automatyczne sprawozdania zbiorcze dla każdej klasy układane alfabetycznie z uwzględnieniem cyfr arabskich i rzymskich.
- **Architektura Local-First, aktualizacje PWA i przejrzystość RODO:** Treści formularzy i dokumentów zapisywane są lokalnie w `IndexedDB` z kontrolą rewizji (bez wysyłania treści dokumentów na serwer i bez automatycznego szyfrowania plików kopii), z lokalnymi fontami, bezpiecznym odzyskiwaniem bazy, ręcznym sprawdzaniem aktualizacji w zakładce „O programie” z zachowaniem przycisku aktualizacji po odłożeniu banera, powiadomieniem po aktualizacji z linkiem do historii zmian oraz obowiązkową zgodą startową (Regulamin RODO, Licencja WLDE, nota o kopiach zapasowych).

## Publikacja na GitHub Pages

Repozytorium jest gotowe do automatycznej publikacji na **GitHub Pages** dzięki plikowi `.github/workflows/deploy.yml` oraz automatycznemu wykrywaniu ścieżki bazowej (`base`) w `vite.config.ts`.

### Kroki wdrożenia:
1. Utwórz nowe repozytorium na GitHubie i wypchnij pliki projektu na gałąź `main` (lub `master`).
2. W repozytorium na GitHubie przejdź do **Settings → Pages**.
3. W sekcji **Build and deployment → Source** wybierz **GitHub Actions**.
4. Po zakończeniu pracy workflow **Publikacja na GitHub Pages** aplikacja będzie dostępna pod adresem:
   `https://<twoja-nazwa-uzytkownika>.github.io/<nazwa-repozytorium>/`

> **Własna domena (Custom Domain) i podgląd linków (`og:image`):** Jeśli podepniesz własną domenę w ustawieniach GitHub Pages, ustaw zmienną środowiskową `VITE_BASE_PATH=/` oraz opcjonalnie `VITE_SITE_URL=https://twoja-domena.pl`, aby podczas budowania wygenerować bezwzględne adresy `og:image` i `twitter:image`.

> **Uwaga dotycząca bezpieczeństwa nagłówków (CSP / `frame-ancestors`):** Polityka CSP w `index.html` jest dostarczana w znaczniku `<meta>`, który zgodnie ze standardem nie obsługuje dyrektywy `frame-ancestors`. Na hostingu statycznym (np. GitHub Pages) nie ma możliwości ustawienia własnych nagłówków odpowiedzi HTTP `Content-Security-Policy: frame-ancestors 'none'` ani `X-Frame-Options` — pełną ochronę przed osadzaniem w ramce (`clickjacking`) można dodać wyłącznie przy publikacji za własnym serwerem HTTP lub reverse proxy.

## Uruchomienie lokalne i weryfikacja

Wymagane środowisko: **Node.js `>= 22.22.2`** (zgodnie z `engines.node` w `package.json` oraz konfiguracją CI) i `npm`.

```bash
npm install
npm run dev
```

Sprawdzenie typów TypeScript, testy automatyczne oraz budowanie wersji produkcyjnej:

```bash
npm run lint
npm test
npm run build
```

## Licencja, regulamin, raporty i historia zmian

Program jest udostępniany **bezpłatnie dla nauczycieli, specjalistów szkolnych, placówek oświatowych oraz do użytku domowego** na warunkach dokumentu **Ograniczona licencja bezpłatnego użytku edukacyjnego i prywatnego (WLDE)** (historycznie WLDE — nie jest to licencja wolnego oprogramowania ani open source; komponenty zewnętrzne podlegają własnym licencjom). Aktualna wersja dokumentów prawnych (`Regulamin i Polityka Prywatności` oraz `Licencja WLDE`) jest oznaczona niezależnie od wersji aplikacji jako `1.8.1`.

- Historia zmian (Changelog): [`CHANGELOG.md`](./CHANGELOG.md)
- Szczegóły licencji: [`LICENSE.md`](./LICENSE.md)
- Noty licencyjne komponentów zewnętrznych: [`public/THIRD_PARTY_NOTICES.txt`](./public/THIRD_PARTY_NOTICES.txt)
- Regulamin i Polityka Prywatności (RODO / IndexedDB): [`REGULAMIN.md`](./REGULAMIN.md)
- Raport audytu i poprawek `1.8.3`: [`docs/RAPORT_AUDYTU_I_NAPRAW_1.8.3.md`](./docs/RAPORT_AUDYTU_I_NAPRAW_1.8.3.md)
- Raport naprawczy `1.8.4`: [`docs/RAPORT_NAPRAWCZY_1.8.4.md`](./docs/RAPORT_NAPRAWCZY_1.8.4.md)
- Raport naprawczy `1.8.12`: [`docs/RAPORT_NAPRAWCZY_1.8.12.md`](./docs/RAPORT_NAPRAWCZY_1.8.12.md)

**Autor:** mgr Krzysztof Jureczek (`kjureczek@proton.me` · `github.com/krzjur-oss`)
