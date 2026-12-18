export type InstructionRole = 'nauczyciel' | 'koordynator' | 'dyrektor';

export const DEFAULT_INSTRUCTION_PRINT_ROLES: InstructionRole[] = [
  'nauczyciel',
  'koordynator',
  'dyrektor',
];

export interface InstructionStep {
  number: string;
  title: string;
  location: string;
  details: string[];
  tip?: string;
  warning?: string;
}

export interface InstructionFaqItem {
  question: string;
  answer: string;
}

export interface InstructionHandoffRow {
  stage: string;
  senderAction: string;
  receiverLocation: string;
  result: string;
}

export interface InstructionComparisonRow {
  feature: string;
  directPdf: string;
  systemPrint: string;
}

export interface RoleInstructionGuide {
  id: InstructionRole;
  tabLabel: string;
  documentTitle: string;
  subtitle: string;
  audience: string;
  overview: string;
  steps: InstructionStep[];
  faq: InstructionFaqItem[];
}

export const ROLE_HANDOFF_MATRIX: InstructionHandoffRow[] = [
  {
    stage: '1. Nauczyciel → Koordynator zespołu',
    senderAction:
      'W panelu bocznym Kreatora kliknij „Wyślij do koordynatora”, wybierz przedmiot, semestr i rok szkolny oraz pobierz plik .json.',
    receiverLocation:
      'Koordynator otwiera w Kreatorze kartę „2a. Zbiorcze sprawozdanie (koordynator przedmiotowy)” lub „2b. Zbiorcze sprawozdanie (edukacja wczesnoszkolna I–III)” → sekcja „02. Zestawienie klas i realizacji podstawy programowej” → „Wczytaj karty od nauczycieli (.json)”.',
    result:
      'Karty trafiają wyłącznie do tego sprawozdania zbiorczego, bez zaśmiecania listy dokumentów koordynatora; następnie przycisk „Zaczytaj z kart (N)” wypełnia tabelę oraz punkty 03–06.',
  },
  {
    stage: '2. Nauczyciel / Specjalista → Nadzór dyrektora',
    senderAction:
      'W panelu bocznym Kreatora (lub w zakładce „Kopia JSON”) kliknij „Wyślij paczkę do dyrektora”, wybierz rok szkolny i dokumenty do przekazania, a potem zapisz plik .json.',
    receiverLocation:
      'Dyrektor przechodzi do zakładki „Nadzór dyrektora” i klika „Importuj paczki nauczycieli (JSON)” lub przeciąga otrzymane pliki do strefy importu.',
    result:
      'Program automatycznie tworzy zbiorcze zestawienia dla każdej klasy i wychowawcy oraz przechowuje uwagi pokontrolne dyrektora.',
  },
  {
    stage: '3. Korekta lub ponowne wysłanie paczki',
    senderAction:
      'Po wprowadzeniu poprawek w karcie wygeneruj nową paczkę .json i przekaż ją ponownie koordynatorowi lub dyrektorowi.',
    receiverLocation:
      'W oknie porównania zmian („Wykryto aktualizację kart” / „Porównanie zmian”) odbiorca decyduje dla każdej różnicy osobno, czy przyjąć nową wersję, czy zachować dotychczasową.',
    result:
      'Zachowana zostaje pełna kontrola nad aktualizacjami bez nadpisywania w ciemno wcześniejszych danych.',
  },
];

export const PRINT_VS_PDF_COMPARISON: InstructionComparisonRow[] = [
  {
    feature: 'Przycisk w aplikacji',
    directPdf: '„Pobierz PDF” / „Pobierz komplet PDF” / „Generuj jeden PDF”',
    systemPrint: '„Drukuj” / „Drukuj tę kartę” / „Drukuj komplet”',
  },
  {
    feature: 'Charakter pliku wynikowego',
    directPdf: 'Bezpośredni plik .pdf zbudowany z arkuszy A4 w przeglądarce (warstwa graficzna stron).',
    systemPrint: 'Natywny wydruk na drukarkę lub systemowe „Zapisz jako PDF” z pełną warstwą tekstową.',
  },
  {
    feature: 'Paginacja i marginesy',
    directPdf: 'Osobne strony A4 z równymi marginesami 20 mm (lewy i prawy) oraz stopką „str. X z Y” na każdy dokument.',
    systemPrint: 'Identyczny układ A4 z równymi marginesami 20 mm i stopką „str. X z Y” w arkuszu @media print.',
  },
  {
    feature: 'Kiedy najlepiej użyć',
    directPdf: 'Szybkie pobranie gotowego pliku do archiwum lub załącznika dla dyrektora bez ustawiania opcji drukarki.',
    systemPrint: 'Drukowanie na papierze oraz tworzenie lekkich, w pełni przeszukiwalnych plików PDF dla dużych kompletów.',
  },
];

export const DATA_SAFETY_AND_RODO_RULES: Array<{ title: string; body: string }> = [
  {
    title: 'Przechowywanie Local-First w przeglądarce (IndexedDB)',
    body: 'Treści wszystkich dokumentów, profil i własne bazy zapisują się wyłącznie lokalnie w bazie IndexedDB przeglądarki. Program nie wysyła danych dokumentów na żadne serwery zewnętrzne. Aby ograniczyć ryzyko automatycznego czyszczenia pamięci przez przeglądarkę, otwórz „Kopia JSON” i kliknij „Sprawdź trwałość danych” (oraz na iOS/iPadOS zainstaluj program jako aplikację na ekranie głównym).',
  },
  {
    title: 'Regularne kopie zapasowe (.json / .zip) i limit 25 MiB',
    body: 'Pliki kopii zapasowych oraz paczek wymiany danych nie są automatycznie szyfrowane przez aplikację — chroń pobrane pliki na urządzeniu i w poczcie zgodnie z procedurą szkoły. W zakładce „Kopia JSON” możesz pobrać pełną kopię albo kopię wybranego roku szkolnego w formacie .json lub skompresowanym .zip. Pojedynczy importowany lub rozpakowany z .zip plik JSON nie może przekraczać 25 MiB.',
  },
  {
    title: 'Minimalizacja danych uczniów (RODO) i status pomocniczy',
    body: 'E-Sprawozdania ma charakter narzędzia pomocniczego. W kartach dotyczących konkretnych uczniów (np. NKL, NDST, opinia o funkcjonowaniu, podsumowania specjalistów) wpisuj wyłącznie dane niezbędne dla procedury szkolnej — tam, gdzie dyrektor na to pozwala, stosuj inicjały lub symbol klasy zamiast pełnych danych identyfikacyjnych.',
  },
  {
    title: 'Aktualizacje programu bez utraty dokumentów',
    body: 'Aplikacja sprawdza dostępność nowej wersji przy otwarciu oraz po kliknięciu „Sprawdź aktualizacje” w „O programie → Informacje o programie”. Gdy zobaczysz baner lub przycisk „Zaktualizuj teraz”, najpierw zamknij otwarte okna importu/eksportu — program bezpiecznie zapisze stan w IndexedDB i przeładuje interfejs do nowej wersji, zachowując wszystkie dokumenty.',
  },
];

export const INSTRUCTION_GUIDES: Record<InstructionRole, RoleInstructionGuide> = {
  nauczyciel: {
    id: 'nauczyciel',
    tabLabel: 'Nauczyciel',
    documentTitle: 'Instrukcja obsługi — Nauczyciel i specjalista',
    subtitle:
      'Kompletny obieg pracy: od konfiguracji profilu i tworzenia kart, przez szablony i paginację A4, aż po bezpieczne przekazanie paczki koordynatorowi lub dyrektorowi.',
    audience: 'Nauczyciele przedmiotowi, wychowawcy klas, edukacja wczesnoszkolna (I–III) oraz specjaliści szkolni (pedagog, psycholog, logopeda, doradca zawodowy, biblioteka, świetlica).',
    overview:
      'Wszystkie karty tworzysz w zakładce „Kreator” na podstawie danych wpisanych raz w zakładce „Profil”. Gotowe dokumenty możesz zablokować przed zmianami, wydrukować lub pobrać jako plik PDF oraz wyeksportować w jednej paczce .json do koordynatora zespołu albo do Nadzoru dyrektora.',
    steps: [
      {
        number: '01',
        title: 'Pierwsze uruchomienie i uzupełnienie zakładki „Profil”',
        location: 'Zakładka górna: Profil',
        details: [
          'Przy pierwszym otwarciu aplikacji zapoznaj się z dokumentami prawnymi (Regulamin RODO, Licencja WLDE, nota o kopiach) i zatwierdź zgodę startową.',
          'Przejdź do zakładki „Profil” i uzupełnij dane placówki, swoje imię i nazwisko, bieżący rok szkolny, nauczane przedmioty, wychowawstwo oraz przypisania programów nauczania i podręczników dla klas.',
          'Dane z Profilu automatycznie uzupełniają nagłówki nowo tworzonych kart oraz podpowiedzi rozwijane przy wyborze klasy, przedmiotu i programu. W razie zmiany szkoły lub roku szkolnego użyj przycisku zastosowania danych profilu do kart.',
        ],
        tip: 'Wpisanie programów i podręczników w Profilu raz oszczędza ręczne przepisywanie numerów dopuszczenia w każdej karcie efektów nauczania.',
      },
      {
        number: '02',
        title: 'Tworzenie i wypełnianie 8 typów dokumentów szkolnych',
        location: 'Kreator → lewy panel → „Dodaj nowy dokument”',
        details: [
          'Kliknij „Dodaj nowy dokument” i wybierz właściwy formularz: 1. Karta efektów nauczania, 2a/2b. Zbiorcze sprawozdania koordynatora, 3. Karta informacyjna nauczyciela (wychowawcy), 4. Podsumowania specjalistów i komórek (6 ról), 5a/5b. Uzasadnienie nieklasyfikowania (NKL), 6. Uzasadnienie oceny niedostatecznej (NDST), 7. Protokół z posiedzenia Rady Pedagogicznej lub 8. Opinia o funkcjonowaniu ucznia w szkole.',
          'Formularz automatycznie zapisuje każdą zmianę w lokalnej bazie przeglądarki (status „Zapisano w IndexedDB” na górnym pasku edytora).',
          'Do pól opisowych (np. wnioski, przebieg pracy, dostosowania) możesz wstawiać gotowe lub własne frazy z zakładki „Wnioski i szablony” bez przepisywania tekstu.',
        ],
        warning:
          'W dokumentach zawierających dane uczniów (NKL, NDST, Opinia o funkcjonowaniu, Karty specjalistów) przestrzegaj zasady minimalizacji danych RODO (inicjały zamiast pełnych danych, jeśli wewnętrzna procedura placówki nie wymaga inaczej).',
      },
      {
        number: '03',
        title: 'Praca w edytorze, podgląd na żywo i paginacja A4',
        location: 'Kreator → górny pasek edytora: Formularz / Podgląd na żywo / Podgląd A4',
        details: [
          'Przełączaj widok między „Formularz” (pełna szerokość pisania), „Podgląd na żywo” (edytor i arkusz A4 obok siebie na szerokich ekranach) oraz „Podgląd A4” (sam dokument do weryfikacji łamania stron).',
          'Każdy dokument jest dzielony na rzeczywiste arkusze A4 z równym lewym i prawym marginesem 20 mm oraz dolną stopką numeracji „str. X z Y” (liczoną osobno dla każdej karty).',
          'Jednoliterowe polskie spójniki i przyimki (a, i, o, u, w, z) są automatycznie wiązane twardą spacją na podglądzie, w eksporcie PDF i podczas wydruku, dzięki czemu nie zostają same na końcu wiersza.',
        ],
      },
      {
        number: '04',
        title: 'Blokowanie zatwierdzonych kart, wyszukiwanie i nowy rok szkolny',
        location: 'Kreator → lista dokumentów w panelu bocznym',
        details: [
          'Filtruj karty po roku szkolnym, wyszukuj po tytule lub typie i sortuj według daty, tytułu albo klasy („Klasa A–Z” porządkuje poprawnie zarówno 2A przed 10A, jak i II A przed IV A).',
          'Po oddaniu dokumentu kliknij na karcie „Zablokuj”, aby chronić treść przed przypadkową edycją lub usunięciem. Zablokowaną kartę nadal można powielić przyciskiem „Duplikuj” albo odblokować przyciskiem „Odblokuj”.',
          'Na początku kolejnego roku szkolnego kliknij „Przenieś karty na nowy rok”, aby szybko utworzyć odblokowane kopie wybranych kart z nowym rokiem szkolnym i zaktualizowanymi okresami.',
        ],
      },
      {
        number: '05',
        title: 'Wysłanie kart przedmiotowych do koordynatora zespołu',
        location: 'Kreator → lewy panel → „Wyślij do koordynatora”',
        details: [
          'Kliknij przycisk „Wyślij do koordynatora” w lewym panelu Kreatora (widoczny, gdy masz co najmniej jeden dokument).',
          'W oknie eksportu upewnij się, że widnieje Twoje imię i nazwisko, wybierz rok szkolny, semestr (I / II / cały rok) oraz zaznacz właściwe karty efektów nauczania danego przedmiotu.',
          'Kliknij pobranie paczki — program zapisze plik .json, który przekazujesz koordynatorowi (np. pocztą służbową lub na szkolny dysk). Jeśli później poprawisz kartę, wygeneruj nową paczkę i wyślij ją ponownie — koordynator zobaczy dokładną listę zmian.',
        ],
      },
      {
        number: '06',
        title: 'Wysłanie pełnej paczki sprawozdań do dyrektora',
        location: 'Kreator → lewy panel → „Wyślij paczkę do dyrektora” (lub zakładka Kopia JSON)',
        details: [
          'Gdy przygotujesz komplet swoich kart za dany semestr lub rok (efekty nauczania, karta informacyjna wychowawcy, załączniki NKL/NDST, podsumowania specjalistów), kliknij „Wyślij paczkę do dyrektora”.',
          'Wybierz rok szkolny i zaznacz dokumenty przeznaczone do nadzoru, a następnie zapisz podpisany plik .json na dysku.',
          'Wyślij ten plik dyrektorowi. Paczka nie zawiera Twoich prywatnych szablonów ani kopii całej bazy — obejmuje wyłącznie wybrane sprawozdania do zestawień klasowych.',
        ],
      },
      {
        number: '07',
        title: 'Wydruk A4, bezpośredni eksport PDF oraz kopia bezpieczeństwa',
        location: 'Górny pasek / panel boczny Kreatora / zakładka Kopia JSON',
        details: [
          'Pojedynczą kartę pobierzesz lub wydrukujesz przyciskami „Pobierz PDF” i „Drukuj tę kartę” nad edytorem. Aby wydrukować lub zapisać wiele kart naraz, zaznacz wybrane karty na liście (lub wybierz „Podgląd (N)”) i użyj „Pobierz komplet PDF” albo „Drukuj komplet”.',
          'Co najmniej raz po zakończeniu prac semestralnych przejdź do zakładki „Kopia JSON” i pobierz pełne archiwum „Pobierz archiwum .ZIP” lub plik „Pobierz kopię .JSON”, aby zabezpieczyć wszystkie karty i własne szablony poza przeglądarką.',
        ],
      },
    ],
    faq: [
      {
        question: 'Czym różni się „Wyślij do koordynatora” od „Wyślij paczkę do dyrektora”?',
        answer:
          'Paczka do koordynatora służy wyłącznie do przekazywania kart efektów nauczania w ramach jednego zespołu przedmiotowego lub edukacji wczesnoszkolnej. Paczka do dyrektora zbiera wszystkie wybrane dokumenty nauczyciela lub wychowawcy (w tym kartę informacyjną wychowawcy, NKL i NDST) na potrzeby zbiorczych zestawień klas w „Nadzór dyrektora”.',
      },
      {
        question: 'Czy mogę poprawić kartę po jej wysłaniu do koordynatora lub dyrektora?',
        answer:
          'Tak. Jeśli karta była zablokowana, kliknij „Odblokuj”, wprowadź poprawki, a następnie ponownie użyj „Wyślij do koordynatora” lub „Wyślij paczkę do dyrektora”. Odbiorca podczas importu nowego pliku .json zobaczy okno porównania zmian i zdecyduje, które pola zaktualizować.',
      },
      {
        question: 'Co zrobić, gdy muszę pracować na innym komputerze (np. w domu i w szkole)?',
        answer:
          'W zakładce „Kopia JSON” pobierz pełną kopię .json lub archiwum .zip na pierwszym komputerze, a na drugim wczytaj ten plik w tej samej zakładce. Zostaną przywrócone dokumenty, profil oraz baza własnych wniosków i szablonów.',
      },
    ],
  },

  koordynator: {
    id: 'koordynator',
    tabLabel: 'Koordynator',
    documentTitle: 'Instrukcja obsługi — Koordynator zespołu przedmiotowego',
    subtitle:
      'Odbiór paczek .json od nauczycieli przedmiotu lub klas I–III, weryfikacja ostrzeżeń o rozbieżnościach, porównywanie poprawek i automatyczne zaczytanie sprawozdania zbiorczego.',
    audience: 'Przewodniczący i koordynatorzy zespołów przedmiotowych oraz koordynatorzy edukacji wczesnoszkolnej (klasy I–III).',
    overview:
      'Koordynator nie musi prosić nauczycieli o wysyłanie całych baz ani ręcznie przepisywać tabel. Bezpośrednio wewnątrz karty „Zbiorcze sprawozdanie koordynatora” wczytuje otrzymane od członków zespołu pliki .json, przegląda ich treść, obsługuje ewentualne poprawki i jednym przyciskiem przelicza sprawozdanie zbiorcze.',
    steps: [
      {
        number: '01',
        title: 'Utworzenie właściwego sprawozdania zbiorczego koordynatora',
        location: 'Kreator → „Dodaj nowy dokument” → punkt 2a lub 2b',
        details: [
          'Wybierz „2a. Zbiorcze sprawozdanie (koordynator przedmiotowy)” dla konkretnego przedmiotu albo „2b. Zbiorcze sprawozdanie (edukacja wczesnoszkolna I–III)” dla zespołu klas I–III.',
          'W sekcji „01. Dane nagłówkowe i zakres sprawozdania” ustaw nazwę zespołu lub przedmiotu, rok szkolny oraz semestr (I albo II). Te ustawienia służą później do sprawdzania zgodności wczytywanych kart od nauczycieli.',
        ],
        tip: 'Jeśli sam również uczysz w zespole i masz w swoim Kreatorze własne karty efektów nauczania, zostaną one automatycznie rozpoznane w kroku 05.',
      },
      {
        number: '02',
        title: 'Gdzie zaimportować paczki .json otrzymane od nauczycieli',
        location: 'Formularz sprawozdania zbiorczego → sekcja „02. Zestawienie klas i realizacji podstawy programowej” → ramka „Karty przedmiotowe otrzymane od nauczycieli”',
        details: [
          'Przewiń formularz aktywnej karty zbiorczej do sekcji „02. Zestawienie klas i realizacji podstawy programowej”.',
          'Tuż nad tabelą klas znajduje się dedykowana ramka „Karty przedmiotowe otrzymane od nauczycieli (N)”. Kliknij niebieski przycisk „Wczytaj karty od nauczycieli (.json)” i wskaż jeden lub wiele plików otrzymanych od członków zespołu.',
          'Uwaga: nie importuj tych plików przez zakładkę „Kopia JSON” (która zastępuje całą bazę przeglądarki). Paczki od nauczycieli wczytujesz wyłącznie wewnątrz konkretnego sprawozdania zbiorczego — dzięki temu nie zaśmiecają listy Twoich własnych dokumentów.',
        ],
        warning:
          'W jednej operacji możesz wczytać wiele plików jednocześnie (z zachowaniem limitu rozmiaru 25 MiB na plik). Program awaryjnie przyjmie również paczkę wyeksportowaną do dyrektora, jeżeli zawiera karty efektów nauczania.',
      },
      {
        number: '03',
        title: 'Obsługa poprawek od nauczyciela i porównanie zmian',
        location: 'Okno „Porównanie zmian” podczas importu paczki .json',
        details: [
          'Jeżeli ten sam nauczyciel wyśle zaktualizowaną paczkę po poprawkach, program automatycznie rozpozna wcześniejszą wersję karty (według identyfikatora karty lub pary nauczyciel + klasa + przedmiot + rok + semestr) i wyświetli okno porównania różnic.',
          'Gdy w jednej partii plików znajduje się kilka wersji tej samej karty (starsza i nowsza), program deterministycznie posortuje je według daty eksportu, pominie starsze warianty i pokaże wyłącznie najnowszą wersję do decyzji.',
          'Dla każdej wykrytej różnicy wybierz „Użyj nowej wersji” lub „Zachowaj obecną”. Po akceptacji zaktualizowana karta zastąpi starszy wpis w ramce otrzymanych kart.',
        ],
      },
      {
        number: '04',
        title: 'Weryfikacja otrzymanych kart i ostrzeżeń zakresu',
        location: 'Tabela w ramce „Karty przedmiotowe otrzymane od nauczycieli”',
        details: [
          'Przy każdej zaimportowanej karcie możesz kliknąć „Podgląd”, aby rozwinąć wszystkie szczegóły: program, podręcznik, ścieżkę indywidualną, konkursy, wyjazdy, program profilaktyczny i wnioski bez otwierania osobnego okna.',
          'Jeżeli wczytana karta dotyczy innego roku szkolnego, innego semestru lub innego przedmiotu niż sprawozdanie zbiorcze, przy nazwisku nauczyciela pojawi się wyraźne ostrzeżenie — możesz usunąć błędny wpis przyciskiem „Usuń”.',
          'Zaznacz lub odznacz pole „Uwzględnij również moje własne karty z sesji podczas zaczytywania”, w zależności od tego, czy łączysz karty zespołu wyłącznie z plików, czy także ze swoimi kartami z Kreatora.',
        ],
      },
      {
        number: '05',
        title: 'Automatyczne zaczytanie tabeli i scalenie wniosków („Zaczytaj z kart”)',
        location: 'Sekcja 02 → przycisk „Zaczytaj z kart (N)”',
        details: [
          'Kliknij „Zaczytaj z kart (N)” po prawej stronie nagłówka sekcji 02 (przycisk działa, gdy w ramce otrzymanych kart lub w Twojej sesji znajduje się co najmniej jedna pasująca karta).',
          'Program automatycznie wypełni tabelę klas i realizacji podstawy programowej (sortując klasy naturalnie i alfabetycznie), zsumuje oceny niedostateczne i celujące oraz przeniesie opisy konkursów, wyjazdów edukacyjnych, realizacji programu wychowawczo-profilaktycznego i wniosków do dalszej pracy.',
          'Powtarzające się wpisy z różnych klas (np. ten sam wyjazd lub wniosek do dalszej pracy) są automatycznie scalane z dopiskiem „Kl. 2A, 2B: …”, zamiast powielać ten sam akapit kilkukrotnie.',
        ],
        tip: 'Po automatycznym zaczytaniu danych możesz ręcznie dopracować tekst w polach 03–06, dodać wiersz przyciskiem „Dodaj klasę” oraz zablokować gotowe sprawozdanie przyciskiem „Zablokuj”.',
      },
      {
        number: '06',
        title: 'Wydruk A4, eksport PDF i przekazanie sprawozdania dalej',
        location: 'Górny pasek edytora / lewy panel Kreatora',
        details: [
          'Sprawdź układ gotowego sprawozdania w „Podgląd A4” — tabele wieloklasowe automatycznie dzielą się między arkuszami A4 z powtórzeniem nagłówka tabeli na nowej stronie i numeracją „str. X z Y”.',
          'Pobierz gotowy dokument przyciskiem „Pobierz PDF” lub wydrukuj przez „Drukuj tę kartę”. Jeśli dyrektor zbiera w swojej bazie także gotowe karty z Kreatora, możesz uwzględnić sprawozdanie zbiorcze w eksporcie „Wyślij paczkę do dyrektora”.',
        ],
      },
    ],
    faq: [
      {
        question: 'Dlaczego nie widzę wczytanego pliku od nauczyciela na liście dokumentów w lewym panelu?',
        answer:
          'To celowe zachowanie programu. Otrzymane karty trafiają wyłącznie do sekcji „Karty przedmiotowe otrzymane od nauczycieli” wewnątrz aktywnego sprawozdania zbiorczego, aby lista Twoich dokumentów po lewej stronie pozostała uporządkowana.',
      },
      {
        question: 'Co zrobić, gdy nauczyciel przez pomyłkę wysłał paczkę przeznaczoną dla dyrektora zamiast dla koordynatora?',
        answer:
          'Nie musi wysyłać jej ponownie, o ile zawiera karty efektów nauczania. Przycisk „Wczytaj karty od nauczycieli (.json)” potrafi rozpoznać i odczytać karty efektów nauczania także z paczki nadzoru dyrektora (z pominięciem innych typów dokumentów).',
      },
      {
        question: 'Czy kliknięcie „Zaczytaj z kart (N)” usunie moje wcześniejsze notatki w tabeli?',
        answer:
          'Przeliczenie tabeli aktualizuje zestawienie klas oraz zagregowane sekcje 03–06 na podstawie wczytanych kart. Jeśli dopisałeś wcześniej własne komentarze poza zaczytanymi kartami, przed ponownym przeliczeniem warto zapisać kopię roboczą przyciskiem „Duplikuj”.',
      },
    ],
  },

  dyrektor: {
    id: 'dyrektor',
    tabLabel: 'Nadzór dyrektora',
    documentTitle: 'Instrukcja obsługi — Nadzór dyrektora',
    subtitle:
      'Zbieranie paczek sprawozdań od nauczycieli i wychowawców, kontrola zmian wersji, automatyczne generowanie zbiorczych raportów klas oraz przygotowanie wydruku lub jednego PDF.',
    audience: 'Dyrektor szkoły, wicedyrektor oraz osoby prowadzące nadzór pedagogiczny nad dokumentacją semestralną i roczną.',
    overview:
      'Zakładka „Nadzór dyrektora” działa jako lokalne centrum zbiorcze placówki. Po zaimportowaniu plików .json od nauczycieli i wychowawców program sam porządkuje klasy alfabetycznie (np. 2A przed 10A, II A przed IV A), zlicza oceny, opóźnienia podstawy, wnioski NKL/NDST i generuje gotowe arkusze A4 dla każdej klasy.',
    steps: [
      {
        number: '01',
        title: 'Zebranie paczek sprawozdań .json od nauczycieli i wychowawców',
        location: 'Nauczyciele: Kreator → „Wyślij paczkę do dyrektora”',
        details: [
          'Poproś nauczycieli, wychowawców i specjalistów o wybranie w swoim programie przycisku „Wyślij paczkę do dyrektora” (w panelu bocznym Kreatora lub w zakładce „Kopia JSON”), wskazanie roku szkolnego i dokumentów oraz przesłanie zapisanego pliku .json.',
          'Wszystkie importowane pliki przetwarzane są lokalnie na komputerze dyrektora w przeglądarce — aplikacja nie wysyła danych do chmury ani na zewnętrzne serwery.',
        ],
        tip: 'Warto ustalić z gronem pedagogicznym jednolity zapis nazw klas w Profilu (np. „4A” zamiast mieszania „4a”, „kl. 4 A”), aby karty różnych nauczycieli trafiały zawsze do jednego wspólnego raportu klasy.',
      },
      {
        number: '02',
        title: 'Masowy import paczek JSON do panelu „Nadzór dyrektora”',
        location: 'Zakładka górna: Nadzór dyrektora → strefa upuszczania lub „Importuj paczki nauczycieli (JSON)”',
        details: [
          'Otwórz zakładkę „Nadzór dyrektora” i przeciągnij otrzymane pliki .json na ramkę importu albo kliknij „Importuj paczki nauczycieli (JSON)” i wskaż wiele plików naraz.',
          'Program weryfikuje format i rozmiar plików (limit pojedynczego pliku: 25 MiB) oraz wyświetla komunikat o liczbie zaimportowanych paczek.',
          'W każdej chwili możesz podejrzeć listę nauczycieli, których paczki znajdują się w nadzorze, klikając zakładkę „Nauczyciele (N)” w lewym panelu, a w razie potrzeby usunąć błędną paczkę ikoną kosza.',
        ],
      },
      {
        number: '03',
        title: 'Rozwiązywanie kolizji nazwisk i porównywanie poprawek',
        location: 'Okna dialogowe podczas ponownego importu paczki',
        details: [
          'Gdy nauczyciel prześle nową paczkę, program dopasowuje ją do istniejącego wpisu po identyfikatorze paczki. Jeśli wykryje nową paczkę od osoby o takim samym imieniu i nazwisku, ale z innego urządzenia lub profilu, zapyta, czy zaktualizować dotychczasową paczkę nauczyciela, czy zapisać ją jako osobną osobę (np. w przypadku zbieżności nazwisk).',
          'Przy aktualizacji istniejącego nauczyciela otwiera się okno porównania zmian („SupervisionDiffModal”), pokazujące zmodyfikowane, dodane oraz usunięte dokumenty i pola — dyrektor decyduje, które zmiany przyjąć.',
        ],
      },
      {
        number: '04',
        title: 'Filtrowanie po roku i semestrze oraz przegląd „Zestawienie klasy”',
        location: 'Nadzór dyrektora → górne filtry i lista „Klasy (N)”',
        details: [
          'Użyj list rozwijanych w prawym górnym rogu, aby zawęzić raporty do konkretnego roku szkolnego oraz semestru („Cały rok (Semestr I i II)”, „Semestr I / śródroczne”, „Semestr II / roczne”).',
          'Wybierz klasę z lewego panelu „Klasy (N)”. Na ekranie „Zestawienie klasy” zobaczysz podsumowanie wskaźników (liczba przedmiotów, nauczycieli, ocen ndst, ocen cel., opóźnień podstawy i wniosków NKL/NDST), tabelę przedmiotów, dane z karty wychowawcy, podsumowania wyjazdów, konkursów, programu profilaktycznego oraz listę wykrytych wniosków NKL/NDST i prac specjalistów.',
        ],
      },
      {
        number: '05',
        title: 'Dodawanie uwag i zaleceń pokontrolnych dyrektora',
        location: 'Zestawienie klasy → sekcja „Uwagi i zalecenia pokontrolne dyrektora”',
        details: [
          'Na dole widoku „Zestawienie klasy” wpisz indywidualne uwagi, wnioski i zalecenia pokontrolne dla danej klasy, roku i semestru.',
          'Uwagi zapisują się automatycznie w lokalnej bazie przeglądarki i są bezpośrednio dołączane do wydruku A4 oraz pliku PDF tej klasy, wraz z miejscem na datę i podpis dyrektora.',
        ],
      },
      {
        number: '06',
        title: 'Weryfikacja „Podgląd A4” i generowanie PDF lub wydruku kompletu klas',
        location: 'Przełącznik „Podgląd A4” oraz przyciski eksportu i druku',
        details: [
          'Przełącz widok na „Podgląd A4”, aby sprawdzić dokładny układ stron przed wydrukiem („Bieżąca klasa” albo „Wybrane / komplet”, z powiększeniem 50%–100%). Każdy raport klasy ma równe marginesy 20 mm z obu stron i własną numerację „str. X z Y”.',
          'Aby pobrać PDF lub wydrukować pojedynczą klasę, użyj przycisków „Pobierz PDF tej klasy” lub „Drukuj”.',
          'Aby wygenerować jeden wspólny plik PDF lub wydruk dla wielu klas naraz, zaznacz wybrane klasy polami wyboru na liście (albo zostaw wszystkie odznaczone, aby objąć cały odfiltrowany zestaw) i kliknij „Generuj jeden PDF” lub „Drukuj” na górnym pasku.',
        ],
        warning:
          'W bezpośrednim eksporcie PDF obowiązuje limit bezpieczeństwa pamięci przeglądarki (maksymalnie 40 arkuszy w jednym przebiegu). Przy bardzo dużej liczbie klas na raz skorzystaj z zaznaczania klas partiami albo przycisku „Drukuj” → „Zapisz jako PDF”.',
      },
    ],
    faq: [
      {
        question: 'Dlaczego ta sama klasa pojawia się na liście dwukrotnie (np. „4A” i „4a” lub „kl. 4A”)?',
        answer:
          'Raporty są grupowane na podstawie nazw klas wpisanych w kartach przez nauczycieli. Jeśli jeden nauczyciel wpisał „4A”, a drugi „kl. 4a”, powstaną dwa osobne zestawienia. Rozwiązaniem jest poprawienie zapisu klasy u jednego z nauczycieli i ponowne zaimportowanie poprawionej paczki.',
      },
      {
        question: 'Czy dyrektor może wyeksportować także całą bazę nadzoru jako kopię zapasową?',
        answer:
          'Tak. Zakładka „Kopia JSON” zapisuje i przywraca nie tylko dokumenty z Kreatora, ale również wszystkie zaimportowane paczki nauczycieli z Nadzoru dyrektora oraz wpisane uwagi pokontrolne dyrektora.',
      },
      {
        question: 'Czy w Nadzorze dyrektora widać także karty informacyjne wychowawców i załączniki NKL/NDST?',
        answer:
          'Tak. Jeżeli wychowawca i nauczyciele dołączą te dokumenty do eksportu „Wyślij paczkę do dyrektora”, w raporcie klasy pojawią się pełne dane wychowawcy (w tym frekwencja, godziny nieusprawiedliwione i zachowanie) oraz statystyki i załączniki NKL/NDST.',
      },
    ],
  },
};
