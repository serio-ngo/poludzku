---
title: Regulamin
description: Zasady korzystania z po ludzku, dane sesji i prawa użytkownika.
lang: pl
slug: terms
---

Obowiązuje od 30 listopada 2026 r.

## Wydawca i kontakt

Serwis po ludzku wydaje Fundacja Serio, ul. Lema 2C/57, 80-126 Gdańsk.

- KRS 0001260622
- NIP 5833576778
- REGON 545486785
- kontakt: kontakt@serio.org.pl

## Co robi serwis

po ludzku pokazuje zadania z GitHuba: czyj jest ruch i co będzie dalej. Czyta dane przez aplikację GitHub App „po ludzku”. Nigdy niczego nie zapisuje w GitHubie.

Publiczne repozytorium otwiera się bez logowania, ale tylko wtedy, gdy jego właściciel zainstalował tę aplikację. Repozytoria prywatne otwierają się tylko po zalogowaniu, jeśli masz do nich dostęp na GitHubie.

## Rekomendowany ruch

Żeby wskazać jeden następny ruch, serwer wysyła do modelu sztucznej inteligencji (AI) u Cloudflare tytuł zadania, etykiety, etap, numery i stany PR, wyniki kontroli (checks), loginy uczestników i osób proszonych o przegląd oraz do 5 ostatnich komentarzy z autorem i czasem, każdy skrócony do 500 znaków. Cloudflare nie przechowuje tych danych po odpowiedzi. Linki buduje serwer z danych GitHuba. Przez 24 godziny zapamiętujemy tylko wynik: działanie, wskazany element i login osoby, bez treści zadania.

## Logowanie przez GitHub

Logujesz się przez GitHub. Przeglądarka zapamiętuje jedno ciasteczko sesji. Ma ono atrybut HTTP-only i zawiera tylko losowy identyfikator.

Serwer trzyma Twój token GitHub u Cloudflare najwyżej przez 8 godzin. Wylogowanie usuwa go od razu. Nie zapisujemy tokenu odświeżania. Po wygaśnięciu sesji zalogujesz się ponownie.

## Pamięć podręczna i awatary

Anonimowe widoki publicznych repozytoriów trafiają do pamięci podręcznej na najwyżej 60 sekund. Przed każdym pokazaniem serwer sprawdza dostęp jeszcze raz.

Awatary pobiera z GitHuba serwer i podaje je z poludzku.info. Twoja przeglądarka nie łączy się z GitHubem.

## Śledzenie i ciasteczka

Nie śledzimy. Nie ma analityki ani reklam. Ciasteczko sesji trzyma Cię zalogowanym. Na czas logowania serwer ustawia jeszcze dwa ciasteczka ważne 10 minut: zabezpieczenie logowania i adres powrotu.

## Dane osobowe

Administratorem danych jest Fundacja Serio. Dane sesji przetwarzamy na podstawie art. 6 ust. 1 lit. b RODO (prowadzenie sesji, o którą prosisz) oraz lit. f (bezpieczeństwo serwisu). Dane zadania wysyłane do modelu AI przetwarzamy na podstawie art. 6 ust. 1 lit. f RODO. Naszym prawnie uzasadnionym interesem jest pokazanie następnego ruchu w zadaniu, które otwierasz.

Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania i przenoszenia danych sesji. Masz też prawo sprzeciwu wobec przetwarzania na podstawie prawnie uzasadnionego interesu. Zgodę na badania w grze możesz wycofać w dowolnym momencie; nie wpływa to na zgodność z prawem wcześniejszego przetwarzania. Możesz złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (PUODO). Napisz na kontakt@serio.org.pl.

Odbiorcy danych:

- Cloudflare przetwarza dane w naszym imieniu: hosting serwisu i model AI, który wskazuje następny ruch.
- GitHub jest osobnym administratorem: logowanie i źródło danych, na własnych zasadach GitHuba.

Cloudflare może przetwarzać dane także poza Europejskim Obszarem Gospodarczym, w tym w USA. Podstawą przekazania jest decyzja Komisji Europejskiej w sprawie unijno-amerykańskich ram ochrony danych (EU-US Data Privacy Framework), a dodatkowo standardowe klauzule umowne w umowie z Cloudflare. Kopię klauzul otrzymasz na prośbę wysłaną na kontakt@serio.org.pl.

## Gra Find the Gap

Gra pod `/game` nie zakłada konta i nie zapisuje adresu IP. Przebieg rozgrywki (dzień, wersja i poziom gry, odwiedzone pokoje, odczytane wskazówki, typy, czasy) zapisujemy do badań tylko wtedy, gdy sam włączysz przełącznik badań albo zapiszesz wynik z pseudonimem, bez identyfikatora gracza. Pseudonim do rankingu zapisujemy tylko, gdy go wpiszesz, razem z wynikiem; dziesięć najlepszych wyników jest widocznych publicznie. Podstawą jest Twoja zgoda (art. 6 ust. 1 lit. a RODO). Dane usuwamy po 365 dniach. Pseudonim usuniemy wcześniej na prośbę wysłaną na kontakt@serio.org.pl.

## Dostępność serwisu

Serwis działa bez gwarancji. Może być niedostępny lub pokazywać dane z opóźnieniem.

## Licencje

Kod jest na licencji MIT. Teksty są na licencji CC BY 4.0.

## Zmiany regulaminu

Zmiany ogłaszamy na tej stronie z nową datą. Obecna wersja obowiązuje od 30 listopada 2026 r.
