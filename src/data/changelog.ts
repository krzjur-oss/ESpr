export const APP_VERSION = '1.8.14';
export const APP_RELEASE_DATE = 'grudzień 2026';

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: string[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '1.8.14',
    date: 'grudzień 2026',
    title: 'Wbudowane centrum instrukcji obsługi (Nauczyciel, Koordynator, Nadzór dyrektora)',
    summary:
      'Dodano w zakładce „O programie → Instrukcja” rozbudowany, oparty na rolach przewodnik po pełnym obiegu dokumentów w szkole wraz z kontekstowymi skrótami w Kreatorze, Zbiorczym sprawozdaniu koordynatora i Nadzorze dyrektora oraz możliwością podglądu, wydruku A4 i bezpośredniego zapisu do pliku PDF dla wybranej roli lub całego kompletu 3 ról.',
    changes: [
      'Utworzono bazę instrukcji (src/data/instructions.ts) oraz widok InstructionGuideView z przełącznikiem ról: Nauczyciel, Koordynator i Nadzór dyrektora, opisem pełnego obiegu pracy (Profil, 8 typów dokumentów, paczki .json, porównywanie zmian, Nadzór dyrektora, kopie JSON/.ZIP z limitem 25 MiB, RODO i aktualizacje PWA), tabelą przekazywania paczek między rolami, porównaniem trybów Pobierz PDF vs Drukuj oraz sekcją FAQ.',
      'Dodano kontekstowe przyciski skrótów otwierające od razu właściwą rolę instrukcji: „Instrukcja obsługi” w panelu bocznym Kreatora (Nauczyciel), „Instrukcja koordynatora” w sekcji „Karty przedmiotowe otrzymane od nauczycieli” (Koordynator), „Instrukcja nadzoru” w górnym pasku Nadzoru dyrektora (Nadzór dyrektora), a także przycisk w sekcji „O programie” i odnośnik w stopce aplikacji.',
      'Dodano drukowalny i paginowany szablon A4 InstructionPrintSheet (PaginatedA4Document z równymi marginesami 20 mm, wiązaniem jednoliterowych polskich spójników oraz osobną numeracją „str. X z Y” dla każdej roli), podgląd A4 w aplikacji oraz pełną integrację z przyciskami „Pobierz PDF” i „Drukuj” w zakładce Instrukcja (dla jednej roli lub całego kompletu 3 ról dla rady pedagogicznej).',
    ],
  },
  {
    version: '1.8.13',
    date: 'grudzień 2026',
    title: 'Rzeczywisty podział stron A4 z numeracją, marginesy 20 mm oraz ochrona spójników',
    summary:
      'Wdrożono fizyczną paginację arkuszy A4 (z numeracją „str. X z Y” w dolnej stopce każdego dokumentu), ujednolicono symetryczne marginesy urzędowe 20 mm z lewej i prawej strony w podglądach, eksporcie PDF i druku systemowym, zabezpieczono jednoliterowe polskie spójniki twardą spacją w całym programie oraz poprawiono zawijanie długich tekstów i wykropkowanych linii.',
    changes: [
      'Dodano rzeczywisty podział dokumentów na osobne arkusze A4 z odstępem między stronami w Podglądzie na żywo, Podglądzie A4 (Kreator i Nadzór dyrektora), bezpośrednim eksporcie PDF oraz druku systemowym (PaginatedA4Document, a4Pagination.ts) — z automatycznym przenoszeniem długich akapitów i wierszy tabel, powtarzaniem nagłówków tabel na kolejnych stronach oraz centralną dolną stopką numeracji („str. X z Y”, liczoną od 1 dla każdego dokumentu osobno, również „str. 1 z 1”).',
      'Ujednolicono lewy i prawy margines arkuszy A4 do równych 20 mm (padding 14mm 20mm 11mm 20mm) w podglądach ekranowych, eksporcie pojedynczych i wielostronicowych plików PDF (blokada szerokości offsetWidth w pdfExport.ts) oraz w arkuszu @media print, a także poprawiono poziome przewijanie powiększonego podglądu bez ucinania lewej krawędzi (ScaledA4PreviewStack).',
      'Wprowadzono automatyczne wiązanie jednoliterowych polskich spójników i przyimków (a, i, o, u, w, z, niezależnie od wielkości liter) twardą spacją (\\u00A0) poprzez moduł polishTypography.ts we wszystkich wydrukach A4, paginacji, stopkach stron, etykietach i komunikatach formularzy (FormPrimitives) oraz zestawieniach Nadzoru dyrektora — bez ingerencji w wartości wpisywane w polach edycyjnych.',
      'Zastąpiono niełamliwe ciągi kropek w formularzach wydruków elastycznymi liniami kropkowanymi i łamliwymi segmentami, dodano bezpieczne zawijanie długich wyrazów (overflow-wrap: anywhere) oraz wyrównano paddingi i obramowania paneli w Edytorze i Nadzorze dyrektora; rozbudowano testy automatyczne Vitest i jsdom do 137 scenariuszy w 9 plikach testowych.',
    ],
  },
  {
    version: '1.8.12',
    date: 'grudzień 2026',
    title: 'Poprawki audytowe: kolejność paczek koordynatora, dostępność (WCAG), RODO i optymalizacja PWA',
    summary:
      'Wdrożono pakiet poprawek po audycie wersji 1.8.11: naprawiono niedeterministyczne sortowanie paczek koordynatora niezależnie od kolejności plików, dodano pułapki fokusu i blokadę tła (inert) we wszystkich oknach dialogowych, powiązano etykiety pól formularzy, doprecyzowano RODO i trwałość danych przeglądarki, uzupełniono noty licencyjne, usunięto robocze pliki Markdown z katalogu publikowanego, zwiększono kontrast wydruków oraz wyeliminowano duplikat html2canvas z paczki produkcyjnej.',
    changes: [
      'Naprawiono klasyfikację wieloplikowych paczek od nauczycieli w Zbiorczym sprawozdaniu koordynatora (sortowanie deterministyczne według exportedAt, packageId i kolejności wejścia bez mutacji tablicy) oraz dodano czytelne liczniki i komunikaty o pominiętych starszych wersjach kart z wczytanej partii (CoordinatorDiffModal, ZbiorczeEfektyForm).',
      'Wprowadzono pełną obsługę fokusu i dostępności WCAG w oknach dialogowych (useDialogFocus z pułapką Tab/Shift+Tab, powrotem fokusu po zamknięciu i ref-counted atrybutem inert na tle oraz bezpiecznymi portalami do body), a także automatyczne wiązanie <label htmlFor> i aria-label w komponentach formularzy (Field, ProfileComboInput, ProfileView, WnioskiDatabaseView i formularze kart).',
      'Dodano wywołanie navigator.storage.persist() i wskaźnik trwałości danych przeglądarki w zakładce „Kopia JSON” (z zaleceniem kopii JSON/ZIP oraz instalacji na ekranie głównym iOS/iPadOS), niedrukowaną podpowiedź minimalizacji danych osobowych (Regulamin § 5.3) w czterech formularzach z danymi uczniów oraz ciemniejszy kontrast pustych komunikatów w wydrukach A4 (text-slate-600).',
      'Zaktualizowano ostrzeżenie RODO przy eksporcie paczki do koordynatora, doprecyzowano zapisy o localStorage/sessionStorage i paczkach koordynatora w Regulaminie oraz poprawiono literówkę w dokumencie prawnym, zaktualizowano public/THIRD_PARTY_NOTICES.txt o wszystkie pakiety produkcyjne i fonty @fontsource/*, przeniesiono roboczy prompt z public/assets/ do docs/ oraz skonfigurowano alias html2canvas -> html2canvas-pro redukujący precache PWA; rozszerzono testy Vitest i jsdom do 124 scenariuszy.',
    ],
  },
  {
    version: '1.8.11',
    date: 'grudzień 2026',
    title: 'Wysyłanie sprawozdań przedmiotowych od nauczycieli do koordynatora',
    summary:
      'Dodano kompletny obieg offline pomiędzy nauczycielami przedmiotów a koordynatorem zespołu: nauczyciel eksportuje wybrane karty efektów nauczania do paczki JSON z wyborem przedmiotu, semestru i roku, a koordynator wczytuje je bezpośrednio do Zbiorczego sprawozdania koordynatora z listą otrzymanych kart, porównaniem zmian i zbiorczym przeliczeniem tabeli.',
    changes: [
      'Dodano przycisk „Wyślij do koordynatora” w panelu bocznym Kreatora oraz dedykowane okno (ExportCoordinatorModal) z filtrowaniem kart efektów nauczania według przedmiotu, semestru (I / II / cały rok) i roku szkolnego oraz podpisem profilu nadawcy.',
      'Rozszerzono Zbiorcze sprawozdanie koordynatora (ZbiorczeEfektyForm) o sekcję „Karty przedmiotowe otrzymane od nauczycieli” umożliwiającą wieloplikowy import paczek JSON (oraz awaryjnie paczek nadzoru zawierających karty efektów) bezpośrednio do wybranego sprawozdania zbiorczego, bez zaśmiecania listy własnych dokumentów koordynatora.',
      'Zaimplementowano podgląd szczegółów i usuwanie otrzymanych kart (w tym ostrzeżenia o rozbieżności roku, semestru lub przedmiotu), opcję łącznego zaczytywania z własnymi kartami sesji bez duplikatów oraz automatyczne wykrywanie poprawek od tego samego nauczyciela z oknem porównania zmian (CoordinatorDiffModal).',
      'Rozszerzono sanitizację kopii zapasowych IndexedDB/JSON, czyszczenie karty, przenoszenie na nowy rok oraz porównywanie zmian w Nadzorze dyrektora o pole otrzymanych kart; rozbudowano testy automatyczne Vitest i jsdom do 111 scenariuszy.',
    ],
  },
  {
    version: '1.8.10',
    date: 'grudzień 2026',
    title: 'Nowy wzór dokumentu: Opinia o funkcjonowaniu ucznia w szkole',
    summary:
      'Rozszerzono Kreator do 8 typów dokumentów szkolnych o formularz i wydruk A4/PDF opinii o funkcjonowaniu ucznia w szkole z kompletem obszarów aktywności i uczestnictwa (3a–3g), informacją o załącznikach WOPFU/ocenie rewalidacyjno-wychowawczej, sekcją wsparcia oraz wnioskami do dalszej pracy.',
    changes: [
      'Dodano nowy typ dokumentu „Opinia o funkcjonowaniu ucznia w szkole” w menu tworzenia dokumentów w Kreatorze (punkt 8) oraz zaktualizowano opis możliwości w zakładce „O programie”.',
      'Zaimplementowano formularz (OpiniaFunkcjonowaniaUczniaForm) obejmujący nagłówek z miejscowością, datą i adnotacją o odbiorze kopii, dane ucznia i cel sporządzenia opinii (z gotowymi podpowiedziami), podstawę opracowania z wyborem dołączanych dokumentów (WOPFU / okresowa ocena funkcjonowania), obszary funkcjonowania 3a–3g (w tym mocne strony, trudności oraz „Życie domowe” z szybkim wpisem „Brak danych potwierdzonych w szkole”), działania nauczycieli i specjalistów oraz wnioski z integracją Bazy wniosków i Szablonów własnych.',
      'Dodano dedykowany szablon wydruku A4 i eksportu PDF (OpiniaFunkcjonowaniaUczniaPrint) wiernie odwzorowujący dwukolumnowy nagłówek (data/miejscowość, pieczęć szkoły, podpis odbioru kopii), sekcje 1–5 z podpunktami a–g, linie kropkowane dla pustych pól oraz podpisy wychowawcy/nauczyciela/specjalisty i dyrektora szkoły.',
      'Zapewniono pełną obsługę opinii w bazie IndexedDB, sanitizacji i walidacji kopii JSON/.zip, alfabetycznym sortowaniu według klas, blokowaniu kart, funkcji „Wyczyść kartę”, przenoszeniu na nowy rok szkolny oraz porównywaniu zmian w Nadzorze dyrektora; rozbudowano testy automatyczne Vitest i jsdom do 104 scenariuszy.',
    ],
  },
  {
    version: '1.8.9',
    date: 'grudzień 2026',
    title: 'Nowy wzór dokumentu: Protokół z posiedzenia Rady Pedagogicznej',
    summary:
      'Rozszerzono Kreator do 7 typów dokumentów szkolnych o pełny formularz i wydruk A4/PDF protokołu z posiedzenia Rady Pedagogicznej wraz z obsługą kworum, porządku i przebiegu obrad, uchwał, załączników oraz podpisów.',
    changes: [
      'Dodano nowy typ dokumentu „Protokół z posiedzenia Rady Pedagogicznej” w menu tworzenia dokumentów w Kreatorze (punkt 7) oraz zaktualizowano opis możliwości w zakładce „O programie”.',
      'Zaimplementowano dedykowany formularz (ProtokolRadyPedagogicznejForm) obejmujący numer protokołu, rok szkolny, rodzaj posiedzenia, nazwę i adres szkoły, datę, godziny i miejsce/tryb zebrania, Przewodniczącego, Protokolanta, frekwencję z kworum (w tym szybkie wyliczanie liczby nieobecnych), dynamiczny porządek i przebieg obrad (Ad 1–Ad N z uchwałami i wynikami głosowań), wolne wnioski, godzinę zamknięcia oraz listę załączników.',
      'Dodano dedykowany szablon wydruku A4 i eksportu PDF (ProtokolRadyPedagogicznejPrint) z pełnym układem sekcji 1–7, liniami kropkowanymi dla pustych pól oraz miejscem na podpisy Przewodniczącego Rady Pedagogicznej i Protokolanta.',
      'Zapewniono pełną obsługę nowego typu dokumentu w bazie IndexedDB, sanitizacji i walidacji kopii zapasowych JSON/.zip, blokowaniu kart, funkcji „Wyczyść kartę”, przenoszeniu na nowy rok szkolny oraz porównywaniu zmian w Nadzorze dyrektora; rozbudowano testy automatyczne Vitest i jsdom do 100 scenariuszy.',
    ],
  },
  {
    version: '1.8.8',
    date: 'grudzień 2026',
    title: 'Poprawki po audycie: PDF, formularze, Nadzór dyrektora, PWA i dostępność',
    summary:
      'Usunięto błędy wykryte podczas audytu całego programu: poprawiono skalowanie bardzo długich wydruków PDF, działanie przycisku „Wyczyść kartę”, przenoszenie załączników na nowy rok, spójność wydruków NKL/NDST, filtrowanie i kompletność danych w Nadzorze dyrektora, przeładowanie po aktualizacji PWA oraz obsługę klawiatury i czytników ekranu.',
    changes: [
      'Naprawiono wyliczanie skali renderowania bardzo wysokich arkuszy PDF (> 15 000 px), umożliwiając bezpieczne zmniejszenie skali poniżej 1 zamiast wymuszania wartości 1 i ucinania płótna; skorygowano także dopasowanie programów i podręczników w Profilu (obsługa klas I–XII oraz eliminacja fałszywego dopasowania słowa „Integracyjna”).',
      'Poprawiono funkcję „Wyczyść kartę” w Kreatorze (resetuje wyłącznie wypełnioną treść z zachowaniem przedmiotu, klasy i danych nagłówkowych, korzystając zawsze z bieżącego Profilu) oraz przenoszenie kart na nowy rok szkolny (przywracanie „Nie dotyczy” w ścieżce indywidualnej oraz dopasowanie okresu klasyfikacji i odświeżanie tytułów załączników NKL/NDST).',
      'Usunięto powielanie znaku „%” w formularzu i wydrukach NKL oraz w Nadzorze dyrektora, ukryto na wydruku NDST ukryte wartości z niezaznaczonych działań oraz naprawiono zachowanie wyszukiwania i zaznaczeń po usunięciu szablonu własnego.',
      'W Nadzorze dyrektora dodano filtrowanie Kart informacyjnych po dacie okresu sprawozdawczego (z zachowaniem kart całorocznych i niejednoznacznych w obu semestrach), reset wybranej klasy przy zmianie filtrów, rozróżnienie kart specjalistów po polu „Uczeń / klasa”, rozszerzono porównywanie wersji o brakujące pola formularzy i tabel oraz uzupełniono widok sieciowy i wydruk A4 o wszystkie zebrane pola wychowawcy i przedmiotów.',
      'Wzmocniono mechanizm aktualizacji PWA (automatyczne przeładowanie po aktywacji oczekującego Service Workera przez SKIP_WAITING), dodano zamykanie okien dialogowych klawiszem Escape, powiązano etykiety pól z polami tekstowymi (htmlFor/id) oraz rozbudowano testy automatyczne Vitest i jsdom do 93 scenariuszy.',
    ],
  },
  {
    version: '1.8.7',
    date: 'grudzień 2026',
    title: 'Alfabetyczne sortowanie klas (cyfry arabskie i rzymskie) w całym programie',
    summary:
      'Ujednolicono naturalne i alfabetyczne sortowanie klas z obsługą zarówno liczb arabskich (np. 2A przed 10A), jak i cyfr rzymskich (np. II A przed IV A) we wszystkich zestawieniach, sprawozdaniach do dyrektora, wydrukach PDF, eksporcie oraz Profilu nauczyciela.',
    changes: [
      'Wprowadzono wspólny mechanizm naturalnego sortowania nazw klas (z obsługą prefiksów typu „kl.”, liczb arabskich, cyfr rzymskich I–XII oraz liter oddziałów bez błędnego rozpoznawania wyrazów takich jak „Integracyjna”).',
      'W sprawozdaniu zbiorczym koordynatora uporządkowano wiersze tabeli oraz scalone listy klas w punktach 03 i 04 („Kl. ...:”) zarówno podczas zaczytywania danych z kart, jak i bezpośrednio podczas wyświetlania, drukowania oraz eksportu do PDF.',
      'W wydruku i eksporcie PDF kompletu kart z Kreatora karty z przypisaną klasą układają się teraz alfabetycznie według klasy, a karty bez klasy (np. specjalisty lub zbiorcze) trafiają na koniec kompletu; w panelu bocznym dodano także opcję sortowania „Klasa A–Z”.',
      'Ujednolicono kolejność klas na liście wyboru oraz w eksportowanej paczce do dyrektora, w zbiorczych raportach klas w Nadzorze dyrektora (z obsługą cyfr rzymskich) oraz na liście klas i podpowiedziach w Profilu nauczyciela; rozbudowano testy automatyczne Vitest i jsdom do 85 scenariuszy.',
    ],
  },
  {
    version: '1.8.6',
    date: 'grudzień 2026',
    title: 'Ręczne sprawdzanie aktualizacji w „O programie” i komunikat po aktualizacji',
    summary:
      'Rozbudowano obsługę aktualizacji aplikacji PWA o przycisk „Sprawdź aktualizacje” w zakładce „O programie”, zachowanie możliwości instalacji po kliknięciu „Później” oraz komunikat powitalny po aktualizacji z przejściem do Historii zmian.',
    changes: [
      'W zakładce „O programie → Informacje o programie” dodano sekcję „Aktualizacje aplikacji” z przyciskiem „Sprawdź aktualizacje” i czytelną informacją o wyniku (nowa wersja gotowa do instalacji, program aktualny, brak połączenia z internetem lub brak aktywnego Service Workera w trybie deweloperskim).',
      'Kliknięcie „Później” na górnym banerze aktualizacji ukrywa baner w bieżącej sesji, zachowując gotową aktualizację oraz aktywny przycisk „Zaktualizuj teraz” w zakładce „O programie” (z ochroną przed przeładowaniem podczas generowania PDF, w trybie RAM, przy konflikcie danych oraz przy otwartych oknach dialogowych).',
      'Po przeładowaniu do nowszej wersji aplikacja wyświetla jednorazowy komunikat z numerem nowej wersji oraz przyciskiem „Zobacz historię zmian” otwierającym bezpośrednio listę nowości (bez pokazywania komunikatu przy pierwszym uruchomieniu przed akceptacją regulaminu).',
      'Zgodnie z założeniami sprawdzanie aktualizacji odbywa się wyłącznie przy uruchomieniu aplikacji oraz ręcznie na żądanie użytkownika (bez odpytywania w tle po powrocie do karty), a zestaw testów automatycznych Vitest i jsdom rozszerzono do 83 scenariuszy.',
    ],
  },
  {
    version: '1.8.5',
    date: 'grudzień 2026',
    title: 'Scalanie powtarzających się wpisów w sprawozdaniu zbiorczym i wyszukiwanie po treści',
    summary:
      'Dodano automatyczne scalanie powtarzających się punktów z kilku klas przy zaczytywaniu sprawozdań zbiorczych (pkt 03 i 04) oraz wyszukiwanie własnych wniosków i szablonów wyłącznie po treści w Bazie wniosków.',
    changes: [
      'W sprawozdaniu zbiorczym koordynatora (zarówno w trybie klas I–III, jak i przedmiotowym) funkcja „Zaczytaj z kart” automatycznie scala powtarzające się wpisy z różnych klas w punktach 03 i 04 (np. „Kl. 1A, 1B: Wyjście do teatru” oraz „• Kl. 1A, 1B: ...” dla wniosków do dalszej pracy).',
      'Wykrywanie powtórzeń działa punkt po punkcie (linia po linii) i ignoruje nadmiarowe spacje, różne znaki wypunktowania (•, -, –, —, *) oraz wielkość liter, łącząc klasy bez ich dublowania i wyświetlając po zaczytaniu podsumowanie liczby kart oraz scalonych wpisów.',
      'W zakładce „Baza wniosków” dodano dedykowane pole wyszukiwania filtrujące jednocześnie własne wnioski oraz szablony własne wyłącznie według ich treści (z podświetlaniem dopasowanych fraz, ignorowaniem polskich znaków, przełącznikiem Wszystkie / Wnioski / Szablony i szybkimi akcjami wstawiania, kopiowania, edycji i usuwania).',
      'W zakładce „Szablony własne” dodano przełącznik zakresu wyszukiwania („Nazwa i treść” / „Tylko treść”) oraz rozbudowano testy automatyczne Vitest i jsdom do 79 scenariuszy.',
    ],
  },
  {
    version: '1.8.4',
    date: 'listopad 2026',
    title: 'Poprawa oceny rozmiaru eksportu ZIP, podział kodu (lazy loading) i porządki dokumentacji',
    summary:
      'Naprawiono ocenę rozmiaru archiwów .zip względem limitów rozpakowanego importu (25 MiB / 60 MiB), wprowadzono leniwe ładowanie panelu kopii zapasowej i okien dialogowych oraz zaktualizowano dokumentację, ścieżki ikon i testy UI.',
    changes: [
      'Poprawiono ocenę rozmiaru eksportu archiwum .zip (evaluateZipBackupExport w importLimits.ts oraz buildBackupZipPackage / buildBackupZipWithStats w zipBackup.ts), aby limit importu był oceniany na podstawie rozmiaru pełnej kopii po rozpakowaniu (25 MiB) oraz łącznego rozmiaru wpisów (60 MiB), a nie rozmiaru skompresowanego pliku .zip.',
      'W zakładce „Kopia JSON” dodano podgląd rozmiaru archiwum .zip zarówno po spakowaniu, jak i po rozpakowaniu oraz zaktualizowano komunikat ostrzegawczy po pobraniu, informując wprost o przekroczeniu limitu po rozpakowaniu.',
      'Rozszerzono podział kodu (React.lazy + Suspense) o BackupJsonView, SharePhrasesModal, ExportSupervisionModal i SupervisionDiffModal, zmniejszając rozmiar głównego pakietu startowego i zachowując pełny precache Workbox offline.',
      'Zaktualizowano ścieżki ikon w index.html na %BASE_URL% (poprawna obsługa wdrożeń w podkatalogu, np. /ESpr/), dodano cache: npm w workflow GitHub Actions, skorygowano odwołania w dokumentacji i regulaminie oraz dodano testy UI (jsdom + @testing-library/react) dla ConfirmModal i BackupJsonView.',
    ],
  },
  {
    version: '1.8.3',
    date: 'listopad 2026',
    title: 'Ochrona danych przy odzyskiwaniu IndexedDB, baner aktualizacji PWA oraz optymalizacja PDF i kopii',
    summary:
      'Zabezpieczono odzyskiwanie zapisu przed nadpisaniem istniejących danych w IndexedDB, dodano kontrolowany przez użytkownika baner aktualizacji PWA, rozdzielono znacznik pełnej i częściowej kopii zapasowej oraz zoptymalizowano zużycie pamięci PDF i podgląd rozmiaru kopii.',
    changes: [
      'Zabezpieczono ponowną próbę zapisu do IndexedDB (retryIndexedDbPersistence) przed ślepym nadpisaniem istniejących w bazie dokumentów po przejściowym błędzie odczytu — przy wykryciu danych w bazie program przywraca stan z IndexedDB lub wymaga jawnego potwierdzenia z obowiązkowym pobraniem kopii JSON.',
      'Wprowadzono interaktywny baner aktualizacji PWA z ochroną przed przeładowaniem podczas generowania PDF, w trybie RAM, przy konflikcie zapisu, przed akceptacją regulaminu oraz przy otwartych oknach dialogowych, wraz z oczekiwaniem na zakończenie zapisu przed aktualizacją.',
      'Rozdzielono śledzenie pełnych i częściowych (zawężonych do roku lub bez baz dodatkowych) eksportów JSON/ZIP, dzięki czemu eksport częściowy nie wycisza przypomnienia o pełnej kopii zapasowej, oraz przeniesiono wyliczanie rozmiaru kopii w zakładce „Kopia JSON” do trybu opóźnionego (debounce).',
      'Usunięto ryzyko utraty równoległych zmian przy imporcie własnych wniosków i szablonów, dodano automatyczne powiadamianie innych kart i obowiązkową próbę kopii przed resetem bazy w ErrorBoundary oraz zamykanie opóźnionych połączeń IndexedDB przy odrzuceniu otwarcia.',
      'W eksporcie PDF wprowadzono natychmiastowe zwalnianie pamięci płócien canvas, kompresję JPEG 0.92 (z bezpiecznym fallbackiem PNG), przycisk „Anuluj” (AbortSignal) oraz limit 40 arkuszy na jedno uruchomienie, a we wszystkich nazwach plików eksportu zastosowano lokalną datę kalendarzową.',
      'Uporządkowano strukturę repozytorium (przeniesiono raporty do katalogu docs/, usunięto zbędne pliki robocze oraz względne tagi og:image/twitter:image bez jawnego adresu publicznego) i rozszerzono zestaw testów automatycznych Vitest.',
    ],
  },
  {
    version: '1.8.2',
    date: 'listopad 2026',
    title: 'Spójność akceptacji regulaminu, eksport zawężony do roku, bezpieczeństwo PDF/ZIP/nadzoru i CSP',
    summary:
      'Naprawiono weryfikację wersji dokumentów prawnych przy starcie, dodano ostrzeżenia rozmiaru oraz eksport zawężony do wybranego roku szkolnego, zabezpieczono obsługę dużych i pustych arkuszy PDF, dodano nagłówek CSP oraz usunięto pliki robocze z katalogu publikowanego.',
    changes: [
      'Rozdzielono wersję aplikacji (1.8.2) od wersji dokumentów prawnych (LEGAL_DOCUMENTS_VERSION = 1.8.1), usunięto automatyczne podstawianie APP_VERSION przy braku pola wersji zgody oraz ujednolicono porównywanie rekordów akceptacji w IndexedDB, localStorage i trybie pamięciowym.',
      'Dodano bieżące wyliczanie rozmiaru kopii JSON i .zip przed eksportem z wyraźnym ostrzeżeniem po przekroczeniu limitu importu (25 MiB) oraz funkcją zawężenia kopii do wybranego roku szkolnego (w tym opcjonalnym wyłączeniem baz dodatkowych) z zachowaniem zgodności formatu.',
      'W eksporcie PDF zapisywane są pominięte puste arkusze (wyświetlane jako ostrzeżenie, a przy pominięciu wszystkich kart — jako błąd), wprowadzono adaptacyjne skalowanie bardzo wysokich kart (limit wysokości i powierzchni płótna) oraz informację w zakładce „O programie” o obrazowym charakterze PDF względem druku tekstowego.',
      'Wzmocniono walidatory JSON (osobne try/catch dla JSON.parse i sanitizerów, odrzucanie nieobsługiwanych wersji > 1, zachowanie kompatybilności ze starszymi kopiami bez pola app, raportowanie obciętych pól > 100 000 znaków), bezpieczne odtwarzanie w ErrorBoundary przy zablokowanej bazie przez inną kartę oraz sekwencyjny import paczek nadzoru z limitem partii i wyborem użytkownika przy kolizji samego imienia i nazwiska.',
      'Zoptymalizowano strumieniową dekompresję ZIP (większy bufor i MessageChannel zamiast setTimeout(0)), dodano politykę CSP i <noscript> w index.html, zaktualizowano tryb aktualizacji Service Workera z oczekiwaniem na zapis przed przeładowaniem, wygenerowano THIRD_PARTY_NOTICES.txt, usunięto pliki robocze z katalogu public/ oraz rozszerzono zestaw testów Vitest do 58 scenariuszy.',
    ],
  },
  {
    version: '1.8.1',
    date: '27.11.2026',
    title: 'Zabezpieczenie importu JSON/ZIP, doprecyzowanie RODO i licencji WLDE oraz testy w CI',
    summary:
      'Wprowadzono limity rozmiaru i strumieniową ochronę dekompresji ZIP przy imporcie, doprecyzowano dokumentację prawną, RODO i status pomocniczy dokumentów oraz włączono testy automatyczne do workflow wdrożeniowego.',
    changes: [
      'Wprowadzono wspólny limit rozmiaru importowanych plików (25 MiB) sprawdzany na file.size przed odczytem z dysku oraz przed wywołaniem JSON.parse() we wszystkich parserach kopii, paczek nadzoru oraz wniosków i szablonów (wraz z instrukcją odzyskania większych archiwów).',
      'Zastąpiono synchroniczne rozpakowywanie archiwów .zip inspekcją katalogu centralnego i strumieniową dekompresją z limitami liczby wpisów (2000), rozmiaru pojedynczego pliku (25 MiB), łącznego rozmiaru (60 MiB), współczynnika kompresji (200:1) oraz odrzucaniem duplikatów nazw i niedozwolonych ścieżek.',
      'Doprecyzowano Regulamin i Politykę Prywatności (RODO, brak automatycznego szyfrowania IndexedDB/eksportów, rola hostingu i ostrzeżenie o danych szczególnych kategorii), dodano komunikat o pomocniczym statusie roboczych dokumentów oraz skorygowano nazwę i postanowienia ograniczonej licencji WLDE (wyjątki ustawowe art. 75 ust. 2–3 i art. 76 pr. aut., licencje zewnętrzne, zrewidowane klauzule odpowiedzialności i zmian regulaminu).',
      'Rozbudowano zestaw testów automatycznych Vitest do 47 scenariuszy (w tym testy bezpieczeństwa importu JSON/ZIP, ochrony przed ZIP bombami i atomowości IndexedDB) oraz dodano krok npm test w workflow GitHub Actions przed budowaniem wersji produkcyjnej.',
    ],
  },
  {
    version: '1.8.0',
    date: '26.11.2026',
    title: 'Bezpośredni eksport PDF, archiwum ZIP, blokada kart oraz zgoda startowa',
    summary:
      'Dodano bezpośrednie pobieranie plików PDF z paskiem postępu, pełne archiwa kopii zapasowej .zip, blokadę zatwierdzonych kart dokumentów, wskaźnik ostatniej modyfikacji oraz obowiązkową akceptację regulaminu przy pierwszym uruchomieniu.',
    changes: [
      'Wprowadzono obowiązkową akceptację Regulaminu, Polityki Prywatności (RODO), Licencji WLDE oraz noty o kopiach zapasowych przy pierwszym uruchomieniu programu (lub na pustej bazie), wraz z wyróżnioną ramką i automatycznymi przypomnieniami o kopii JSON/ZIP.',
      'Dodano eksport i import pełnego archiwum kopii zapasowej w formacie .zip w zakładce „Kopia JSON” (zawierającego pełną kopię do przywrócenia, profil, wszystkie karty dokumentów w osobnych plikach oraz bazy własnych wniosków, szablonów i paczek nadzoru).',
      'Zintegrowano bibliotekę jsPDF (wraz z html2canvas-pro) umożliwiającą bezpośrednie generowanie i pobieranie pojedynczych kart, kompletów sprawozdań oraz zbiorczych raportów klas w Nadzorze dyrektora jako pliki .pdf.',
      'Dodano widoczny pasek postępu (progress bar) i licznik przetwarzanych dokumentów podczas generowania plików PDF, z zachowaniem przycisku „Drukuj” jako alternatywy.',
      'Dodano wskaźnik „Ostatnia modyfikacja” (data i godzina) obok tytułu karty w widoku edycji dokumentów.',
      'Dodano funkcję blokady i archiwizacji pojedynczych kart dokumentów („Zablokuj (archiwum)” / „Odblokuj”) w panelu bocznym oraz nagłówku formularza — chroniącą zatwierdzone lub archiwalne dokumenty przed przypadkową edycją, czyszczeniem, usunięciem, nadpisaniem z Profilu oraz wstawianiem wniosków i szablonów (przy duplikowaniu lub przenoszeniu na nowy rok kopie pozostają odblokowane).',
      'Rozbudowano zestaw testów automatycznych Vitest (40 testów) o weryfikację eksportu/importu archiwów .zip, generowania PDF, zgody startowej, przypomnień o kopiach oraz blokowania kart dokumentów.',
    ],
  },
  {
    version: '1.7.1',
    date: '25.11.2026',
    title: 'Utwardzenie zapisu IndexedDB, walidacji kopii i pełny tryb offline',
    summary:
      'Wprowadzono ochronę przed konfliktami zapisu między kartami, atomowy import danych, bezpieczną migrację starszego archiwum, lokalne fonty offline oraz zestaw testów automatycznych.',
    changes: [
      'Dodano transakcyjną kontrolę rewizji danych w IndexedDB oraz kolejkę serializującą zapisy, chroniącą przed nadpisaniem nowszych zmian z innej karty przeglądarki.',
      'Rozszerzono wskaźnik i komunikaty statusu zapisu (zapisywanie, zapisano, konflikt wersji z możliwością wczytania nowszych danych z bazy, błąd zapisu oraz tryb awaryjny w pamięci RAM z ponowną próbą zapisu i eksportem JSON).',
      'Uszczelniono walidację oraz atomowość importu pełnych kopii JSON, paczek nadzoru oraz paczek wniosków i szablonów (odrzucanie duplikatów identyfikatorów i nieprawidłowych struktur przed jakąkolwiek zmianą w bazie).',
      'Zabezpieczono migrację ze starszego zapisu localStorage (zachowanie klucza źródłowego przy błędzie odczytu, uszkodzeniu lub nieudanym zapisie w IndexedDB) oraz wydłużono bezpieczne zwalnianie adresów Blob przy pobieraniu plików JSON.',
      'Dołączono lokalnie używane kroje pisma (Plus Jakarta Sans, Source Serif 4, JetBrains Mono), eliminując zewnętrzne żądania do Google Fonts i zapewniając 100% niezależności offline PWA.',
      'Zaostrzono konfigurację TypeScript (strict oraz noUncheckedIndexedAccess) i dodano testy automatyczne Vitest + fake-indexeddb.',
    ],
  },
  {
    version: '1.7',
    date: '25.11.2026',
    title: 'Nadzór dyrektora i zaawansowane wyszukiwanie wniosków',
    summary:
      'Dodano eksport podpisanych paczek sprawozdań przez nauczycieli, panel Nadzoru dyrektora z automatycznymi sprawozdaniami zbiorczymi dla każdej klasy oraz wyszukiwanie pełnotekstowe w bazie wniosków.',
    changes: [
      'Dodano eksport podpisanej profilem nauczyciela paczki sprawozdań do nadzoru (z wyborem roku, semestru i kart).',
      'Dodano panel „Nadzór dyrektora” z wielokrotnym importem paczek nauczycieli, wykrywaniem poprawek oraz interaktywnym porównaniem zmian przed aktualizacją.',
      'Wprowadzono automatyczne budowanie i aktualizowanie jednego sprawozdania zbiorczego dla każdej klasy (przedmioty, realizacja podstawy, oceny ndst/celujące, NKL/NDST, wychowawstwo i wnioski) z gotowym wydrukiem A4.',
      'Rozbudowano wyszukiwanie w bazie wniosków oraz w oknie wstawiania wniosków o przeszukiwanie treści i tytułów, obsługę wielu słów, dokładnych fraz, ignorowanie polskich znaków oraz podświetlanie dopasowań.',
    ],
  },
  {
    version: '1.6',
    date: '25.11.2026',
    title: 'Poziomy klas i numery zatwierdzenia podręczników w Profilu',
    summary:
      'Przypisania przedmiotów w Profilu obsługują teraz zakresy klas oraz osobny numer podręcznika z automatycznym dopasowaniem.',
    changes: [
      'Dodano pole „Poziom / klasy” (np. 1-4, 5-8, 4, 5A) oraz „Numer podręcznika / zatwierdzenia” przy stałych przypisaniach w Profilu, wraz z szybkim powielaniem wpisu dla kolejnych klas.',
      'Rozbudowano Kartę efektów nauczania oraz wydruk A4 o dedykowane pole i komórkę tabeli dla numeru podręcznika.',
      'Wprowadzono automatyczne dopasowywanie programu, tytułu oraz numeru podręcznika na podstawie zarówno wybranego przedmiotu, jak i klasy.',
    ],
  },
  {
    version: '1.5',
    date: '25.11.2026',
    title: 'Nowe formularze NKL / NDST oraz Historia zmian',
    summary:
      'Dodano oficjalne załączniki klasyfikacyjne dla nieklasyfikowania i oceny niedostatecznej oraz zakładkę Changelog.',
    changes: [
      'Dodano formularz i wydruk A4: „Uzasadnienie nieklasyfikowania ucznia z przedmiotu” (wariant za I półrocze oraz roczny).',
      'Dodano formularz i wydruk A4: „Uzasadnienie oceny niedostatecznej z przedmiotu” (za I półrocze / rocznej) z pełną listą obserwacji ucznia, podjętych działań nauczyciela, współpracy z rodzicami oraz planu pracy na kolejny okres.',
      'Dodano obsługę nowych załączników w archiwum lat szkolnych, przenoszeniu na nowy rok, szablonach własnych oraz kopii JSON.',
      'Dodano sekcję Historia zmian (Changelog) w zakładce „O programie”, w której najnowsze wydanie jest rozwinięte domyślnie, a starsze wersje pozostają zwinięte.',
    ],
  },
  {
    version: '1.4',
    date: '24.11.2026',
    title: 'Sortowanie kart i bezpośredni wydruk kompletu z panelu bocznego',
    summary:
      'Usprawniono nawigację po archiwum oraz uruchamianie drukowania zbiorczego jednym kliknięciem.',
    changes: [
      'Dodano menu sortowania w panelu bocznym według daty utworzenia (Najnowsze / Najstarsze) oraz tytułu (A–Z).',
      'Dodano pola wyboru przy kartach w panelu bocznym oraz przycisk jednego kliknięcia do natychmiastowego wydruku lub eksportu PDF przefiltrowanych albo zaznaczonych dokumentów z wybranego roku szkolnego.',
    ],
  },
  {
    version: '1.3',
    date: '24.11.2026',
    title: 'Szablony własne fragmentów i wymiana baz JSON',
    summary:
      'Możliwość zapisywania dowolnych fragmentów tekstu jako szablony oraz dzielenia się wpisami między nauczycielami.',
    changes: [
      'Wprowadzono „Szablony własne” z opcją zapisania zaznaczonego fragmentu lub całej treści pola oraz szybkiego wstawiania do formularzy.',
      'Rozbudowano zakładkę „Wnioski i szablony” o pełne zarządzanie i edycję szablonów.',
      'Dodano niezależny eksport i import samych własnych wniosków oraz szablonów jako lekki plik JSON (z opcją scalania bez duplikatów lub zastąpienia).',
    ],
  },
  {
    version: '1.2',
    date: '24.11.2026',
    title: 'Rozwijane podpowiedzi z Profilu oraz dokumentacja WLDE',
    summary:
      'Szybsze wypełnianie formularzy danymi z Profilu oraz wbudowane informacje o licencji i prywatności.',
    changes: [
      'Dodano rozwijane podpowiedzi z Profilu nauczyciela i archiwum (szkoła, przedmiot, klasa, program, podręcznik, rok, data) w polach kreatora.',
      'Dodano zakładkę „O programie, regulamin i licencja” z Regulaminem i Polityką Prywatności (RODO) oraz Wolną Licencją Domowo-Edukacyjną (WLDE).',
    ],
  },
  {
    version: '1.1',
    date: '24.11.2026',
    title: 'Baza IndexedDB, archiwum lat szkolnych i stałe programy',
    summary:
      'Bezpieczne przechowywanie dużych archiwów oraz przygotowanie pracy na kolejne lata szkolne.',
    changes: [
      'Zmieniono silnik zapisu z localStorage na lokalną bazę IndexedDB z przyrostowym zapisem zmian i automatyczną migracją danych.',
      'Dodano filtrowanie i grupowanie archiwum dokumentów według lat szkolnych w panelu bocznym.',
      'Dodano stałe przypisanie numeru programu i tytułu podręcznika do przedmiotów w Profilu oraz kreator przenoszenia wybranych kart na nowy rok szkolny.',
    ],
  },
  {
    version: '1.0',
    date: '24.11.2026',
    title: 'Pierwsze wydanie E-Sprawozdań (Offline-First PWA)',
    summary:
      'Podstawowa wersja aplikacji do tworzenia, podglądu A4 i drukowania sprawozdań szkolnych.',
    changes: [
      'Udostępniono 4 główne formularze: Karta efektów nauczania, Zbiorcze sprawozdanie koordynatora (z automatycznym zliczaniem kart klasowych), Karta informacyjna nauczyciela oraz Podsumowania specjalistów.',
      'Dodano wbudowaną bazę wniosków do dalszej pracy, podgląd wydruku A4 na żywo, izolowane drukowanie PDF, eksport/import pełnej sesji JSON oraz wsparcie instalacji PWA offline.',
    ],
  },
];
