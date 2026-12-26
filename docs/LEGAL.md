# Regulamin i polityka prywatności

Szkice są pod `/regulamin` i `/polityka-prywatnosci`. **Nie obowiązują**: mają napis „Projekt” i oznaczone luki.
Przygotowało je narzędzie AI na podstawie działania aplikacji, więc przed publikacją musi je sprawdzić prawnik.

## Jak je uruchomić

1. Uzupełnij dane firmy w `apps/web/src/lib/company.ts`.
2. Zastąp pozostałe luki `<Gap>` treścią w `apps/web/src/pages/legal/`.
3. Po akceptacji prawnika ustaw `LEGAL_EFFECTIVE_FROM` w `company.ts`, np. `'1 marca 2027 r.'`. Napis „Projekt”
   zniknie, a test nie przejdzie, jeśli została jakaś luka.
4. Dodaj akceptację regulaminu przy rejestracji razem z zapisem jej daty (dziś aplikacja o nią nie prosi).

Zasady płatności w regulaminie opisują `billing.plan.ts`. Zmiana naliczania wymaga zmiany regulaminu.

## Decyzje szkoły

- czas trwania umowy i okres wypowiedzenia,
- do kiedy można bezpłatnie odwołać zajęcia 1:1 i co przy późniejszym odwołaniu,
- z jakim wyprzedzeniem szkoła zapowiada zmianę cen,
- sposoby płatności poza kartą,
- czy zajęcia są nagrywane,
- hosting i biuro rachunkowe.

## Pytania do prawnika

- Czy po usunięciu danych osoby wystarczy zachować płatności bez nazwiska, czy księgowość wymaga danych płatnika przez 5 lat?
  Dziś aplikacja usuwa nazwisko od razu, a administrator ma wcześniej zrobić eksport.
- Czy brak zwrotu za nieobecność na zajęciach grupowych i opłata za późne odwołanie 1:1 są dopuszczalne wobec konsumenta?
- Czy zawarcie umowy przez odpowiedź na e-mail wystarcza i jak udokumentować żądanie rozpoczęcia zajęć przed upływem 14 dni?
- Czy szkoła musi już udostępnić funkcję odstąpienia online („przycisk odstąpienia”, dyrektywa 2023/2673, stosowana od
  19 czerwca 2026)? Według dostępnych opracowań polska ustawa jest wciąż projektem (UC169), nie sprawdzono tego w źródle urzędowym.
- Czy nowelizacja ustawy o świadczeniu usług drogą elektroniczną (Dz.U. 2026 poz. 1296) zmienia wymagania wobec regulaminu?
- Jaka podstawa prawna jest właściwa dla danych dziecka i czy potrzebna jest zgoda rodzica (art. 8 RODO)?
  Dziś rodzic potwierdza, że jest opiekunem i zgadza się na konto dziecka (`CONSENT_TEXT` w `ParentConsent.tsx`). To nie jest
  zgoda na przetwarzanie danych: szkic polityki opiera je na umowie z rodzicem.
- Czy brak tej zgody ma blokować konto dziecka założone przez szkołę? Dziś tylko pokazuje przypomnienie.
- Jak długo przechowywać dane o nauce po zakończeniu umowy?
- Czy szkoła podlega obowiązkom ochrony małoletnich (standardy, weryfikacja osób pracujących z dziećmi)?
