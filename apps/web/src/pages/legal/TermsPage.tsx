import { Link } from 'react-router-dom';
import { MIN_DAYS_TO_PAY, PAYMENT_DUE_DAY } from '@academy/shared';
import { Company, Gap, LegalLayout, LegalSection } from '@/components/public/LegalLayout';

// The payment rules describe `apps/api/src/modules/billing/billing.plan.ts`: change both together.
export default function TermsPage() {
  return (
    <LegalLayout title="Regulamin">
      <LegalSection title="1. Kto prowadzi szkołę">
        <p>
          Szkołę językową Academy prowadzi <Company field="name" />, <Company field="address" />, NIP <Company field="taxId" />, <Company field="registry" />.
        </p>
        <p>Kontakt: <Company field="email" />, <Company field="phone" />.</p>
      </LegalSection>

      <LegalSection title="2. Czego dotyczy regulamin">
        <ol>
          <li>Regulamin określa zasady korzystania z konta w aplikacji oraz zasady zajęć językowych online.</li>
          <li><b>Konto</b> jest bezpłatne. Pokazuje plan zajęć, materiały, obecność i płatności oraz wysyła powiadomienia.</li>
          <li><b>Zajęcia</b> są płatne i odbywają się na żywo przez internet, w grupie albo jeden na jeden.</li>
          <li><b>Klient</b> to osoba, która zawiera umowę: pełnoletni uczeń albo rodzic lub opiekun prawny dziecka.</li>
        </ol>
      </LegalSection>

      <LegalSection title="3. Co jest potrzebne technicznie">
        <ul>
          <li>urządzenie z dostępem do internetu i aktualną przeglądarką z włączoną obsługą JavaScript i plików cookie,</li>
          <li>mikrofon i głośnik lub słuchawki, a najlepiej także kamera,</li>
          <li>adres e-mail (nie dotyczy dziecka, które dostaje własny login).</li>
        </ul>
        <p>Zajęcia odbywają się w Google Meet lub innym narzędziu, do którego link jest podany przy zajęciach.</p>
      </LegalSection>

      <LegalSection title="4. Konto">
        <ol>
          <li>Umowa o prowadzenie konta zostaje zawarta po wypełnieniu formularza rejestracji i potwierdzeniu adresu e-mail. Trwa bezterminowo.</li>
          <li>Konto dziecka zakłada rodzic lub opiekun prawny po zalogowaniu na własne konto albo szkoła na jego prośbę. Rodzic odpowiada za to, jak dziecko korzysta z konta.</li>
          <li>Podaj prawdziwe dane i nie udostępniaj hasła innym osobom.</li>
          <li>Nie wolno umieszczać w aplikacji treści bezprawnych, próbować dostać się do cudzych danych ani zakłócać jej działania.</li>
          <li>Możesz zrezygnować z konta w każdej chwili, bez podania przyczyny, pisząc na adres <Company field="email" />. Rezygnacja z konta nie kończy sama umowy o zajęcia.</li>
          <li>Jeśli naruszasz regulamin, szkoła może zablokować konto. Najpierw wezwie do zaprzestania naruszeń, chyba że zagrażają one innym osobom lub bezpieczeństwu danych.</li>
        </ol>
      </LegalSection>

      <LegalSection title="5. Umowa o zajęcia">
        <ol>
          <li>Rejestracja w aplikacji nie zobowiązuje do zakupu zajęć.</li>
          <li>Po rejestracji szkoła kontaktuje się z Klientem i ustala z nim grupę lub zajęcia indywidualne, terminy, cenę i datę rozpoczęcia.</li>
          <li>Przed zawarciem umowy szkoła przesyła te ustalenia e-mailem razem z regulaminem i informacją o prawie odstąpienia. Umowa zostaje zawarta, gdy Klient potwierdzi je w odpowiedzi.</li>
          <li>Umowa trwa <Gap>na czas nieokreślony czy do końca semestru lub roku szkolnego</Gap>. Klient może ją wypowiedzieć <Gap>okres wypowiedzenia</Gap>, pisząc na adres <Company field="email" />.</li>
        </ol>
      </LegalSection>

      <LegalSection title="6. Ceny i płatności">
        <ol>
          <li>Cena pojedynczych zajęć jest ustalana przed zawarciem umowy. Podajemy ceny brutto w złotych.</li>
          <li>Za zajęcia ze stałego terminu grupy powstaje jedna płatność za miesiąc. Jest sumą cen zajęć zaplanowanych w tym miesiącu. Termin zapłaty to {PAYMENT_DUE_DAY}. dzień miesiąca, ale nie wcześniej niż {MIN_DAYS_TO_PAY} dni od wystawienia.</li>
          <li>Za zajęcia dodane poza stałym terminem, w tym jeden na jeden, powstaje osobna płatność z terminem {MIN_DAYS_TO_PAY} dni.</li>
          <li>Przy każdej płatności widać listę zajęć, z których wynika kwota. Kto dołącza w trakcie miesiąca, płaci tylko za zajęcia od dnia zapisu.</li>
          <li>Płacić można kartą przez Stripe albo <Gap>inne sposoby, np. przelew na konto</Gap>.</li>
          <li>Zmiana ceny wymaga powiadomienia Klienta e-mailem co najmniej <Gap>ile dni</Gap> wcześniej i nie dotyczy zajęć już opłaconych. Klient, który się na nią nie zgadza, może zakończyć umowę przed jej wejściem w życie.</li>
        </ol>
      </LegalSection>

      <LegalSection title="7. Odwołanie zajęć i nieobecność">
        <ol>
          <li>Jeśli szkoła odwoła zajęcia, Klient za nie nie płaci. Gdy zajęcia były już opłacone, ich cena obniża następną płatność, a na życzenie Klienta szkoła zwraca pieniądze.</li>
          <li>O odwołaniu zajęć szkoła powiadamia w aplikacji. Zmianę terminu uzgadnia z Klientem wcześniej.</li>
          <li>Nieobecność ucznia na zajęciach grupowych nie obniża płatności, bo zajęcia odbywają się dla pozostałych uczestników.</li>
          <li>Zajęcia jeden na jeden Klient może odwołać bez opłaty najpóźniej <Gap>ile godzin</Gap> przed rozpoczęciem. Przy późniejszym odwołaniu <Gap>czy zajęcia są płatne w całości, w części, czy można je odrobić</Gap>.</li>
        </ol>
      </LegalSection>

      <LegalSection title="8. Prawo odstąpienia od umowy">
        <ol>
          <li>Klient, który jest konsumentem, może odstąpić od umowy zawartej na odległość w ciągu <b>14 dni</b> od jej zawarcia, bez podania przyczyny. To samo prawo ma przedsiębiorca prowadzący jednoosobową działalność, jeśli umowa nie ma dla niego charakteru zawodowego.</li>
          <li>Wystarczy wysłać oświadczenie przed upływem tego terminu na adres <Company field="email" />. Można użyć wzoru z końca regulaminu, ale nie trzeba. Szkoła potwierdzi e-mailem, że je dostała.</li>
          <li>Szkoła zwraca pieniądze w ciągu 14 dni od otrzymania oświadczenia, tym samym sposobem, którym zapłacił Klient, chyba że zgodzi się on na inny bez dodatkowych kosztów.</li>
          <li>Jeśli zajęcia mają się zacząć przed upływem 14 dni, Klient musi tego wyraźnie zażądać e-mailem. Gdy potem odstąpi od umowy, płaci tylko za zajęcia, które odbyły się do tego czasu.</li>
          <li>Prawo odstąpienia wygasa, gdy szkoła przeprowadzi wszystkie zajęcia objęte umową za wyraźną zgodą Klienta, który wcześniej został o tym poinformowany.</li>
        </ol>
      </LegalSection>

      <LegalSection title="9. Materiały i przebieg zajęć">
        <ol>
          <li>Materiały są przeznaczone do własnej nauki uczestnika. Nie wolno ich publikować ani sprzedawać bez zgody szkoły.</li>
          <li>Zajęć nie wolno nagrywać bez zgody szkoły i wszystkich uczestników. <Gap>czy szkoła sama nagrywa zajęcia; jeśli tak, potrzebne są osobne zasady</Gap></li>
        </ol>
      </LegalSection>

      <LegalSection title="10. Reklamacje">
        <ol>
          <li>Reklamacje dotyczące zajęć, płatności lub działania aplikacji można wysłać na adres <Company field="email" />. Opisz, co się stało i czego oczekujesz.</li>
          <li>Szkoła odpowiada w ciągu 14 dni od otrzymania reklamacji, e-mailem. Brak odpowiedzi w tym czasie oznacza, że reklamacja konsumenta została uznana.</li>
          <li>Konsument może też skorzystać z pomocy powiatowego lub miejskiego rzecznika konsumentów, Inspekcji Handlowej albo innego podmiotu z listy <a href="https://uokik.gov.pl" target="_blank" rel="noreferrer">UOKiK</a>. Zawsze może też pójść do sądu.</li>
        </ol>
      </LegalSection>

      <LegalSection title="11. Dane osobowe i zmiany regulaminu">
        <ol>
          <li>Zasady przetwarzania danych opisuje <Link to="/polityka-prywatnosci">polityka prywatności</Link>.</li>
          <li>Szkoła może zmienić regulamin z ważnego powodu: gdy zmieni się prawo, działanie aplikacji lub sposób prowadzenia zajęć. Powiadomi o tym e-mailem co najmniej 14 dni wcześniej. Kto nie zgadza się na zmianę, może zakończyć umowę.</li>
          <li>Do umów stosuje się prawo polskie. Regulamin nie ogranicza praw, które konsument ma na podstawie przepisów.</li>
        </ol>
      </LegalSection>

      <LegalSection title="Wzór oświadczenia o odstąpieniu od umowy">
        <div className="space-y-2 rounded-lg border border-border bg-card p-5">
          <p>Adresat: <Company field="name" />, <Company field="address" />, <Company field="email" /></p>
          <p>Ja/My(*) niniejszym informuję/informujemy(*) o moim/naszym odstąpieniu od umowy o świadczenie następującej usługi:</p>
          <p>Data zawarcia umowy:</p>
          <p>Imię i nazwisko konsumenta(-ów):</p>
          <p>Adres konsumenta(-ów):</p>
          <p>Podpis konsumenta(-ów) (tylko jeżeli formularz jest przesyłany w wersji papierowej):</p>
          <p>Data:</p>
          <p className="text-sm text-muted-foreground">(*) Niepotrzebne skreślić.</p>
        </div>
      </LegalSection>
    </LegalLayout>
  );
}
