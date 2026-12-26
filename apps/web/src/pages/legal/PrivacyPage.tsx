import { Company, Gap, LegalLayout, LegalSection } from '@/components/public/LegalLayout';

const PURPOSES: { purpose: string; basis: string }[] = [
  { purpose: 'Prowadzenie konta i zajęć: plan, materiały, obecność, powiadomienia, kontakt w sprawie grupy', basis: 'umowa lub działania przed jej zawarciem, art. 6 ust. 1 lit. b RODO' },
  { purpose: 'Dane dziecka zapisanego przez rodzica', basis: 'uzasadniony interes: wykonanie umowy z rodzicem, art. 6 ust. 1 lit. f RODO' },
  { purpose: 'Rozliczenia, księgowość i podatki', basis: 'obowiązek prawny, art. 6 ust. 1 lit. c RODO' },
  { purpose: 'Bezpieczeństwo aplikacji: blokada po błędnych logowaniach, logi, kopie zapasowe', basis: 'uzasadniony interes, art. 6 ust. 1 lit. f RODO' },
  { purpose: 'Reklamacje i dochodzenie roszczeń', basis: 'obowiązek prawny i uzasadniony interes, art. 6 ust. 1 lit. c i f RODO' },
];

export default function PrivacyPage() {
  return (
    <LegalLayout title="Polityka prywatności">
      <LegalSection title="1. Kto odpowiada za dane">
        <p>
          Administratorem danych jest <Company field="name" />, <Company field="address" />, NIP <Company field="taxId" />. W sprawach danych osobowych pisz na adres <Company field="email" />.
        </p>
      </LegalSection>

      <LegalSection title="2. Jakie dane zbieramy">
        <ul>
          <li><b>Konto:</b> imię, nazwisko, adres e-mail, hasło (zapisane tak, że nie da się go odczytać) i telefon, jeśli go podasz.</li>
          <li><b>Dziecko:</b> imię, nazwisko, login, hasło i powiązanie z kontem rodzica. Nie potrzebujemy adresu e-mail dziecka.</li>
          <li><b>Nauka:</b> grupy, terminy zajęć, obecność i ewentualna notatka do niej.</li>
          <li><b>Płatności:</b> kwoty, terminy, status i zajęcia, których dotyczą. Numer karty podajesz wyłącznie firmie Stripe, my go nie widzimy.</li>
          <li><b>Dane techniczne:</b> liczba błędnych logowań, sesje logowania i logi serwera. Adresu IP używamy do ochrony przed zgadywaniem haseł.</li>
        </ul>
        <p>Dane dostajemy od Ciebie, od rodzica, który zakłada konto dziecku, albo od nauczyciela, który zaznacza obecność. Podanie danych jest dobrowolne, ale bez nich nie założysz konta ani nie zapiszesz się na zajęcia. Telefon nie jest wymagany.</p>
      </LegalSection>

      <LegalSection title="3. Po co i na jakiej podstawie">
        <dl className="divide-y divide-border border-y border-border">
          {PURPOSES.map(({ purpose, basis }) => (
            <div key={purpose} className="py-3">
              <dt className="font-medium">{purpose}</dt>
              <dd className="text-muted-foreground">{basis}</dd>
            </div>
          ))}
        </dl>
        <p>Nie wysyłamy reklam, nie profilujemy i nie podejmujemy decyzji automatycznie w sposób, który miałby dla Ciebie skutki prawne.</p>
      </LegalSection>

      <LegalSection title="4. Kto ma dostęp do danych">
        <ul>
          <li><b>Nauczyciele</b> widzą dane uczniów ze swoich zajęć, a <b>rodzice</b> dane swoich dzieci.</li>
          <li><Gap>firma hostingowa i kraj serwera</Gap>: serwer aplikacji.</li>
          <li><b>Backblaze</b>: kopie zapasowe w Unii Europejskiej, zaszyfrowane przed wysłaniem.</li>
          <li><b>Resend</b>: wysyłka e-maili.</li>
          <li><b>Stripe</b>: płatności kartą. W części spraw, np. przy zapobieganiu oszustwom, Stripe sam jest administratorem danych.</li>
          <li><b>Google</b>: spotkania w Google Meet i wydarzenia w kalendarzu szkoły.</li>
          <li><b>Sentry</b>: zgłoszenia błędów aplikacji, w Unii Europejskiej. Zawierają numer konta, bez imienia, e-maila i adresu IP.</li>
          <li><Gap>biuro rachunkowe, jeśli szkoła z niego korzysta</Gap></li>
        </ul>
        <p>Dane przekazujemy też organom państwa, jeśli wymaga tego prawo. Nie sprzedajemy danych.</p>
        <p>Resend, Stripe, Google, Backblaze i Sentry to grupy amerykańskie, więc dane mogą trafić do USA. Podstawą jest decyzja Komisji Europejskiej o ochronie danych (Data Privacy Framework) lub standardowe klauzule umowne. Kopię zabezpieczeń dostaniesz, pisząc do nas. <Gap>potwierdzić podstawę dla każdej firmy przy podpisywaniu umów powierzenia</Gap></p>
      </LegalSection>

      <LegalSection title="5. Jak długo przechowujemy dane">
        <ul>
          <li><b>Konto i dane o nauce:</b> do usunięcia konta, a po zakończeniu umowy do przedawnienia roszczeń. <Gap>okres do potwierdzenia przez prawnika</Gap></li>
          <li><b>Płatności i dokumenty księgowe:</b> 5 lat, licząc od końca roku, w którym minął termin zapłaty podatku.</li>
          <li><b>Sesje logowania:</b> do 7 dni bez aktywności.</li>
          <li><b>Kopie zapasowe:</b> dane usunięte z aplikacji znikają z kopii po około dwóch miesiącach.</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Twoje prawa">
        <p>Możesz:</p>
        <ul>
          <li>dostać kopię swoich danych,</li>
          <li>poprawić je,</li>
          <li>zażądać ich usunięcia lub ograniczenia przetwarzania,</li>
          <li>przenieść je do innej firmy,</li>
          <li>sprzeciwić się przetwarzaniu, które opiera się na uzasadnionym interesie.</li>
        </ul>
        <p>Kopię danych pobierzesz od razu w aplikacji: w menu wybierz „Pobierz moje dane”. Rodzic dostaje w niej także dane swoich dzieci.</p>
        <p>W pozostałych sprawach napisz na adres <Company field="email" />. Odpowiemy najpóźniej w ciągu miesiąca. W imieniu dziecka prawa te wykonuje rodzic lub opiekun prawny.</p>
        <p>Możesz też złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych: ul. Stanisława Moniuszki 1A, 00-014 Warszawa, <a href="https://uodo.gov.pl" target="_blank" rel="noreferrer">uodo.gov.pl</a>.</p>
      </LegalSection>

      <LegalSection title="7. Pliki cookie i pamięć przeglądarki">
        <p>Używamy tylko tego, co jest niezbędne do działania aplikacji, dlatego nie pytamy o zgodę:</p>
        <ul>
          <li>plik cookie <code>refresh_token</code>, który utrzymuje zalogowanie, do 7 dni,</li>
          <li>pamięć przeglądarki z podstawowymi danymi zalogowanej osoby i wybranym motywem (jasny lub ciemny).</li>
        </ul>
        <p>Nie używamy narzędzi analitycznych ani reklamowych. Strona płatności Stripe i Google Meet mają własne zasady dotyczące plików cookie.</p>
      </LegalSection>

      <LegalSection title="8. Zmiany">
        <p>O ważnych zmianach tej polityki powiadomimy e-mailem osoby, które mają konto.</p>
      </LegalSection>
    </LegalLayout>
  );
}
