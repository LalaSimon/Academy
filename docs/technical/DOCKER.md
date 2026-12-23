# Konfiguracja Docker

## Serwisy (docker-compose.yml — development)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    ports: ["127.0.0.1:5432:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]
    environment:
      POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD

  minio:
    image: pgsty/minio   # fork; oficjalny obraz zniknął z Docker Huba
    ports: ["127.0.0.1:9000:9000", "127.0.0.1:9001:9001"]  # API + Console
    command: server /data --console-address ":9001"
    volumes: [minio_data:/data]
    environment:
      MINIO_ROOT_USER, MINIO_ROOT_PASSWORD

  db-role:   # zakłada ograniczone konto POSTGRES_APP_USER i kończy pracę
    image: postgres:16-alpine

  migrate:   # profil `tools`, uruchamiany ręcznie
    command: npx prisma migrate deploy

  api:
    build: ./apps/api
    ports: ["3000:3000"]
    depends_on: [postgres, db-role]
    volumes: [./apps/api:/app]  # hot reload
    environment: .env

  web:
    build: ./apps/web
    ports: ["5173:5173"]
    volumes: [./apps/web:/app]  # hot reload
```

## Zmienne środowiskowe (.env.example)

```env
# Database
DATABASE_URL="postgresql://user:password@postgres:5432/academy"

# JWT
JWT_SECRET=your-secret-key-here
JWT_REFRESH_SECRET=your-refresh-secret-here
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# MinIO
MINIO_ENDPOINT=minio
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=academy-files

# Email
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASS=password

# Google OAuth (Meet integration)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=

# Payments
PRZELEWY24_MERCHANT_ID=
PRZELEWY24_POS_ID=
PRZELEWY24_CRC=
PRZELEWY24_API_KEY=

# App
FRONTEND_URL=http://localhost:5173
API_URL=http://localhost:3000
```

## Komendy deweloperskie

```bash
# Start całego stacku
docker-compose up -d

# Tylko baza danych (do lokalnego developmentu API bez Dockera)
docker-compose up -d postgres minio

# Migracje Prisma — na koncie właściciela; API ma konto bez praw do schematu
docker compose run --rm migrate
docker compose run --rm migrate npx prisma migrate dev --name nazwa

# Prisma Studio (UI do bazy)
docker-compose exec api npx prisma studio

# Logi konkretnego serwisu
docker-compose logs -f api

# Reset bazy danych
docker-compose down -v && docker-compose up -d
```

## Produkcja (docker-compose.prod.yml)

Instrukcja: `DEPLOYMENT.md`. Różnice względem dev:
- obrazy z `apps/*/Dockerfile`, bez montowania kodu
- porty na hoście (80/443) ma tylko `web`, czyli Caddy z TLS i plikami frontendu
- `migrate` biegnie przy każdym starcie, przed API
- osobna nazwa projektu (`academy-prod`), więc osobne wolumeny niż w dev
