# Kopie zapasowe

`scripts/backup.sh` zapisuje **bazę i pliki** w jednej zaszyfrowanej kopii poza serwerem (`restic`).
Zostają wszystkie kopie z ostatnich 3 dni, 7 dziennych i 4 tygodniowe. Kopia **nie zawiera** pliku `.env`.

## Odtworzenie po awarii

Potrzebne: serwer z Dockerem, plik `.env` i hasło `RESTIC_PASSWORD`.

```bash
git clone https://github.com/LalaSimon/Academy.git && cd Academy   # tylko na nowym serwerze
# wgraj zapisany plik .env, potem: chmod 600 .env

scripts/backup.sh list             # dostępne kopie
scripts/backup.sh restore          # najnowsza; konkretna: restore ID
docker compose -f docker-compose.prod.yml up -d --build --wait
```

Potem zaloguj się i sprawdź ostatnie zajęcia, płatności i otwarcie jednego materiału.

- Na czas odtwarzania aplikacja jest zatrzymana. Zmiany nowsze niż kopia znikają z aplikacji.
- Poprzednia baza nie jest kasowana, zostaje jako `before_restore_DATA`. Usuń ją po sprawdzeniu danych:
  `docker compose -f docker-compose.prod.yml exec postgres sh -c 'dropdb -U "$POSTGRES_USER" before_restore_DATA'`
- Plików dodanych po kopii odtworzenie nie usuwa. Pliki, które są w kopii, wracają do stanu z kopii.
- Gdy odtwarzanie przerwie błąd, bieżąca baza zostaje bez zmian. Uruchom aplikację ostatnim poleceniem.
- Po odtworzeniu sprawdź w Stripe płatności z czasu po kopii: aplikacja o nich nie wie.

## Uruchomienie na serwerze (raz)

1. **Backblaze B2**: konto w regionie UE, prywatny bucket, klucz aplikacji ograniczony do tego bucketu.
2. W ustawieniach bucketu (*Lifecycle*) wybierz przechowywanie poprzednich wersji przez **30 dni**. Dzięki temu
   kopie skasowane przez kogoś, kto przejął serwer, da się przez ten czas odzyskać.
3. Uzupełnij w `.env`: `RESTIC_REPOSITORY`, `RESTIC_PASSWORD` (`openssl rand -hex 32`), `BACKUP_S3_KEY_ID`,
   `BACKUP_S3_SECRET`.
4. **Zapisz cały `.env` w menedżerze haseł.** Bez `RESTIC_PASSWORD` kopii nie da się odczytać, nikt go nie odzyska.
5. Pierwsza kopia:

```bash
scripts/backup.sh init
scripts/backup.sh run
```

6. Harmonogram (`crontab -e` użytkownika, który ma dostęp do Dockera; popraw ścieżki). `PING_URL` to adres
   z monitora zadań cron, np. healthchecks.io: gdy kopia się nie uda, ping nie przyjdzie i dostaniesz maila.
   Bez tego nieudane kopie wyjdą na jaw dopiero przy awarii.

```cron
0 3 * * * cd /opt/Academy && scripts/backup.sh run >> $HOME/academy-backup.log 2>&1 && curl -fsS PING_URL > /dev/null
```

Przed każdą aktualizacją aplikacji kopię robi `scripts/deploy.sh`.

## Sprawdzanie, że kopie działają

- `scripts/test-backup.sh` stawia osobne środowisko, robi kopię, odtwarza ją po zmianie danych i po utracie
  serwera, a potem po sobie sprząta. Działa też w CI przy każdym PR-ze. Nie dotyka prawdziwych danych.
- **Raz w miesiącu** odtwórz prawdziwą kopię na innym komputerze lub serwerze według instrukcji z góry.
  Próba w CI sprawdza skrypt, a nie to, czy produkcyjne kopie są kompletne.

## Dane osobowe

Dane usuniętej osoby zostają w kopiach około miesiąca, a w poprzednich wersjach w B2 do 30 dni dłużej.
Trzeba to podać w polityce prywatności, a z dostawcą dysku zawrzeć umowę powierzenia (ROADMAP 6.1).
Po odtworzeniu starszej kopii usuń ponownie konta, które usunięto po jej wykonaniu.
