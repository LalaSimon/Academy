# Wdrożenie produkcyjne

Decyzja z 2026-12-27: **jeden VPS w UE, a na nim strona, API, baza i pliki**. Kopie zapasowe w innej firmie
(Backblaze B2). Serwera jeszcze nie kupujemy: najpierw muszą być gotowe rzeczy z listy niżej.

## Zanim kupimy serwer

- [ ] Dane firmy, regulamin i polityka prywatności (ROADMAP 6.1). Bez nich Stripe nie włączy płatności
- [ ] Oferta i ceny na stronie głównej
- [ ] Domena
- [ ] Konta: serwer, Backblaze B2 (region UE), Resend, Stripe w trybie live. Z każdym dostawcą, który
      dotyka danych uczniów, umowa powierzenia przetwarzania

## Dlaczego tak

- **API musi działać w dokładnie jednej instancji.** Zadania `@Cron` siedzą w procesie API, więc druga
  instancja wysyłałaby przypomnienia podwójnie. Na jednym serwerze tak jest od razu.
- **Skala jest mała:** na start 1 nauczyciel, do 30 godzin zajęć tygodniowo i do 60 uczniów. Cały stack zajmuje
  bez ruchu ok. 240 MB pamięci, a wideo idzie przez Google Meet. Wystarczą 2 rdzenie i 4 GB.
- **Dane dzieci zostają w UE**, a rachunek jest stały.
- **Postgres i pliki stoją na tym samym serwerze**, więc jego awaria zatrzymuje wszystko naraz. Chronią przed tym
  kopie poza serwerem: przy awarii można stracić najwyżej dane od ostatniej nocnej kopii.

## Dostawcy

Ceny i dostępność sprawdzone u dostawców 2026-12-27. **Przed zakupem sprawdź ponownie**, w 2026 mocno się zmieniały.

| | Parametry | Miesięcznie | Dostępność |
|---|---|---|---|
| **OVHcloud VPS-1** (wybór 1) | 2 rdzenie, 4 GB, 40 GB, Warszawa | 19,20 zł netto; przy umowie na rok 16,32 zł | wyprzedany, większe plany też |
| **netcup VPS 500** (wybór 2) | 2 rdzenie, 4 GB, 64 GB, Niemcy, Austria lub Holandia | 9,50 € z VAT 19%; przy umowie na rok 8,26 € | można zamawiać |
| Hetzner CX23 | 2 rdzenie, 4 GB, 40 GB, Niemcy lub Finlandia | 5,99 € netto | niedostępny |
| AWS Lightsail | 2 rdzenie, 4 GB, 80 GB | 24 $ netto | dostępny |
| AWS: serwer + RDS + S3 | baza zarządzana, Frankfurt | ok. 37 $ netto (wyliczone z cennika) | dostępny |

- Kupujemy OVH, jeśli wróci do sprzedaży. Jeśli nie, netcup na początek z umową miesięczną.
- **Vercel i Cloudflare** odpadają: wymagałyby przeróbki API i bazy u kolejnej firmy. Cloudflare przydaje się do DNS.
- **AWS z bazą zarządzaną** ma sens, gdy utrata jednego dnia danych stanie się nie do przyjęcia. Aplikacja działa
  w Dockerze na zwykłym Postgresie, więc można ją przenieść bez pisania od nowa.

Do serwera dochodzi domena (orientacyjnie 50–80 zł rocznie), B2 (przy małej ilości danych ok. 1 € miesięcznie),
prowizja Stripe i Resend (na start darmowy plan).

Źródła: [OVHcloud](https://www.ovhcloud.com/pl/vps/), [netcup](https://www.netcup.com/en/server/vps),
[Hetzner](https://www.hetzner.com/cloud/cost-optimized/), [Lightsail](https://aws.amazon.com/lightsail/pricing/).

## Jak to jest połączone

```
Internet ── 80/443 ── web (Caddy: TLS + pliki strony) ── /api/* ── api ─┬─ postgres
                                                                        └─ minio (pliki)
scripts/backup.sh (cron na serwerze) ── zaszyfrowana kopia bazy i plików ── Backblaze B2
```

Porty na serwerze ma tylko Caddy. Baza i MinIO są dostępne wyłącznie w sieci Dockera.

## 1. Przygotowanie serwera (raz)

Ubuntu 24.04. Rekord A domeny musi już wskazywać na serwer. Jako root:

```bash
apt-get update && apt-get -y upgrade
apt-get install -y git curl ufw unattended-upgrades
curl -fsSL https://get.docker.com | sh

# Konto do wdrożeń. Dostęp do Dockera oznacza w praktyce prawa roota: klucz traktuj jak hasło do serwera.
adduser --disabled-password --gecos "" deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
install -m 600 -o deploy -g deploy ~/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys

ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# Zapas pamięci na budowanie obrazów
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# Automatyczne poprawki bezpieczeństwa, w razie potrzeby z restartem w nocy
cat > /etc/apt/apt.conf.d/52academy <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
CONF

install -d -o deploy -g deploy /opt/Academy
```

**Sprawdź w drugim oknie, że `ssh deploy@SERWER` wpuszcza kluczem.** Dopiero potem wyłącz logowanie hasłem:

```bash
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\n' > /etc/ssh/sshd_config.d/00-academy.conf
sshd -t && systemctl restart ssh
```

## 2. Pierwsze uruchomienie

Jako `deploy`:

```bash
git clone https://github.com/LalaSimon/Academy.git /opt/Academy && cd /opt/Academy
cp .env.prod.example .env && chmod 600 .env

# Losuje hasła wewnętrzne
for k in POSTGRES_PASSWORD POSTGRES_APP_PASSWORD JWT_SECRET MINIO_ROOT_PASSWORD RESTIC_PASSWORD; do
  sed -i "s/^$k=$/$k=$(openssl rand -hex 32)/" .env
done
grep -E '^[A-Z_0-9]+=$' .env      # to uzupełnij ręcznie: domena, Resend, Stripe, B2

docker compose -f docker-compose.prod.yml up -d --build --wait
curl https://TWOJA-DOMENA/api/v1/health        # {"status":"ok"}

# Pierwszy admin; hasło pokazuje się tylko raz
docker compose -f docker-compose.prod.yml exec api \
  node dist/cli/create-admin EMAIL IMIĘ NAZWISKO
```

Od razu potem:

1. zapisz cały `.env` w menedżerze haseł,
2. zrób pierwszą kopię i ustaw harmonogram: [BACKUP.md](BACKUP.md). **Bez działających kopii aktualizacja się nie wykona**,
3. włącz zgłaszanie błędów i sprawdzanie dostępności: [MONITORING.md](MONITORING.md),
4. sprawdź logowanie każdą rolą, utworzenie zajęć, płatność i mail do prawdziwej skrzynki (także czy nie wpada do spamu).

## 3. Aktualizacja

```bash
scripts/deploy.sh
```

Bierze najnowszy `main`, buduje obrazy, robi kopię, uruchamia migracje i dopiero wtedy podmienia aplikację (krótka
przerwa). Gdy budowanie, kopia albo migracja się nie uda, **stara wersja działa dalej**.

### Przycisk na GitHubie (opcjonalnie)

Actions → **Deploy** → *Run workflow*. Nic nie wdraża się samo po scaleniu PR-a. Bez poniższych ustawień przycisk kończy
się błędem i niczego nie zmienia.

1. `ssh-keygen -t ed25519 -f academy-deploy -N ""` na swoim komputerze.
2. Na serwerze dopisz do `/home/deploy/.ssh/authorized_keys` jedną linię. Ten klucz potrafi wtedy tylko wdrożyć `main`:
   `command="/opt/Academy/scripts/deploy.sh",restrict TREŚĆ_PLIKU_academy-deploy.pub`
3. GitHub → Settings → Environments → `production`: ogranicz do brancha `main`, dodaj zmienną `DOMAIN` oraz sekrety
   `DEPLOY_SSH_KEY` (plik `academy-deploy`) i `DEPLOY_KNOWN_HOSTS` (wynik `ssh-keyscan -t ed25519 DOMENA`; porównaj
   odcisk z tym na serwerze: `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`).
4. Usuń klucz ze swojego komputera.

## 4. Gdy aktualizacja się nie uda

**Nowa wersja działa źle.** Wróć do poprzedniej, jej numer wypisał `deploy.sh`:

```bash
scripts/deploy.sh NUMER_COMMITA
```

Dane zostają, a zmiany w strukturze bazy się nie cofają. Jeśli nowa migracja usunęła coś, czego stara wersja potrzebuje,
przywróć też kopię sprzed wdrożenia (tracisz zmiany wprowadzone po niej):

```bash
scripts/backup.sh list
scripts/backup.sh restore ID
scripts/deploy.sh NUMER_COMMITA
```

**Migracja się nie udała.** Aplikacja działa w starej wersji, ale kolejne wdrożenia będą odrzucane (`P3009`), dopóki
nie oznaczysz migracji jako cofniętej. Najpierw sprawdź, czy nie zostawiła zmian w bazie, potem:

```bash
docker compose -f docker-compose.prod.yml run --rm migrate npx prisma migrate resolve --rolled-back NAZWA_MIGRACJI
```

Popraw migrację w repozytorium i wdróż jeszcze raz.

`scripts/test-deploy.sh` ćwiczy to na osobnym środowisku (zła migracja, aktualizacja, powrót) i działa w CI przy każdym
PR-ze. Przygotowania serwera i przycisku na GitHubie **nie dało się sprawdzić bez serwera**.

## Staging na własnym komputerze

Do pokazania aplikacji testerowi, bez serwera i domeny:

```bash
scripts/staging.sh up      # wypisze adres, loginy i hasło
scripts/staging.sh down    # wyłącza, dane zostają
scripts/staging.sh reset   # wyłącza i kasuje dane stagingu
```

To stack produkcyjny z osobną bazą i zmyśloną szkołą, wystawiony przez Cloudflare Tunnel.
Maile trafiają na `MAIL_DEV_REDIRECT_TO`, płatności są testowe. Działa, dopóki komputer
nie śpi. Po `down` i `up` adres jest nowy. Nie wpisywać prawdziwych danych osobowych.
