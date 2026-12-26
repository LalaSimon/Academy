# Monitoring

Skąd wiadomo, że coś się zepsuło:

| Co | Kto pilnuje | Stan |
|----|-------------|------|
| Błąd w API, w zadaniu w tle lub w przeglądarce | Sentry, mail do właściciela | działa po podaniu kluczy |
| Cała aplikacja nie odpowiada | zewnętrzne sprawdzanie `/api/v1/health` | do włączenia po wdrożeniu |
| Kopia zapasowa się nie zrobiła | healthchecks.io, patrz [BACKUP.md](BACKUP.md) | do włączenia po wdrożeniu |

## Sentry

Organizacja `szymon-lala` (prywatne konto właściciela, dane w UE), projekty `academy-api` i `academy-web`.

Bez kluczy nic nie jest wysyłane: tak działa dev, testy i CI. Na serwerze klucze (DSN) wpisz do `.env`
i przebuduj aplikację, bo klucz przeglądarki trafia do plików przy budowaniu:

```bash
npx sentry auth login
npx sentry dsn list szymon-lala/academy-api    # SENTRY_DSN
npx sentry dsn list szymon-lala/academy-web    # SENTRY_DSN_WEB
docker compose -f docker-compose.prod.yml up -d --build --wait
```

DSN nie jest hasłem: pozwala tylko dopisać błąd, nie odczytać dane.

### Co trafia do Sentry

- **Wysyłamy:** treść błędu, miejsce w kodzie, adres strony bez parametrów i `user.id`.
- **Nie wysyłamy:** adresów IP, miasta, e-maili, nagłówków, ciasteczek, treści żądań ani nagrań ekranu.

Pilnują tego `apps/api/src/instrument.ts` i `apps/web/src/instrument.ts`. **Od wersji 11 biblioteka
domyślnie wysyła wszystko**, więc przy jej aktualizacji sprawdź, czy nie doszła nowa kategoria
`dataCollection`. Usuwanie IP i miasta jest dodatkowo włączone w ustawieniach obu projektów
(Security & Privacy): przy zakładaniu nowego projektu trzeba to powtórzyć.

Dlatego w `logger.error` i w treści wyjątków **nie wpisuj imion, e-maili ani tytułów zajęć**, tylko `id`.
Adresy e-mail i zapytania cytowane przez Prismę są wycinane, ale imienia w zdaniu nic nie rozpozna.

### Co zgłasza API

- każdy nieobsłużony wyjątek (`AllExceptionsFilter`),
- każdy `logger.error` (`SentryLogger`), bo naliczanie, przypomnienia i Google łapią błędy i tylko je zapisują.

`HttpException` nie jest zgłaszany: to świadoma odpowiedź. Inaczej awaria bazy wysyłałaby zgłoszenie
z `/health` co 10 sekund.

## Dostępność

Po wdrożeniu dodaj monitor adresu `https://DOMENA/api/v1/health` co minutę: w Sentry (Alerts → Uptime)
albo w innej usłudze. Musi działać **poza serwerem**, bo wyłączony serwer sam niczego nie zgłosi.
Adres zwraca 503, gdy nie działa baza.

## Logi

`docker compose -f docker-compose.prod.yml logs api --tail 100`. Każdy kontener trzyma najwyżej 50 MB
(5 plików po 10 MB), starsze wpisy znikają same.
