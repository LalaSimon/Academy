# Roadmap — Plan Rozwoju

> **Zasada:** Nie przechodzimy do kolejnej fazy dopóki poprzednia nie jest w 100% ukończona.

---

## Faza 0 — Planowanie i Setup ✅

- [x] Dokumentacja projektu (`docs/`) — OVERVIEW, BUSINESS, ARCHITECTURE, TESTING, API, DATABASE, DOCKER
- [x] Inicjalizacja repozytorium Git + push na GitHub → https://github.com/LalaSimon/Academy (prywatne)
- [x] Konfiguracja `.gitignore` — chroni .env, node_modules, dist, coverage, playwright-report
- [x] Ochrona brancha `main` — **włączona 2026-07-31** po upublicznieniu repo (wcześniej blokowana: `403 Upgrade to GitHub Pro` dla repo prywatnego). Wymagane zielone `API`, `Web`, `E2E`; `strict` (branch musi być zaktualizowany o `main` przed merge); force-push i kasowanie `main` zablokowane; `enforce_admins` obejmuje właściciela
- [x] Setup monorepo — Turborepo + npm workspaces; `apps/api` (NestJS), `apps/web` (React), `packages/shared` (typy TS)
- [x] Docker Compose (`docker-compose.yml`) — PostgreSQL 16, Redis 7, MinIO; `docker-compose.test.yml` — izolowana baza testowa port 5433 tmpfs
- [x] NestJS boilerplate (`apps/api/src/`) — ValidationPipe, CORS, cookie-parser, global prefix `/api/v1`
- [x] React boilerplate (`apps/web/src/`) — Vite 8, TanStack Query, Zustand, Axios, React Router
- [x] Prisma schema (`apps/api/prisma/schema.prisma`) — wszystkie modele: User, Group, Class, Attendance, Material, Payment; migracja `init` wykonana
- [x] Tailwind CSS v4 (`@tailwindcss/vite`) + shadcn/ui — komponenty w `apps/web/src/components/ui/`
- [x] CI — GitHub Actions (`.github/workflows/ci.yml`): dwa równoległe joby `api` i `web`, każdy lint→build→test; Node 24
- [x] Playwright config (`playwright.config.ts`) — katalog `e2e/`, Chromium, webServer na dev
- [x] Dodatkowe biblioteki UI: Framer Motion, Recharts, React Big Calendar

**Jak uruchomić środowisko dev:**
```bash
docker compose up -d   # wszystko: postgres, redis, minio, api, web
```

---

## Faza 1 — Core MVP ✅

### 1.1 — Auth ✅

- [x] `PrismaService` + `PrismaModule` (@Global) — `apps/api/src/prisma/`
- [x] `AuthModule` — `apps/api/src/modules/auth/`
  - `AuthService` — login (argon2 verify), logout, refresh (token rotation), getMe
  - `AuthController` — POST `/login`, `/refresh`, `/logout`; GET `/me`
  - Refresh token w httpOnly cookie (`refresh_token`), access token w response body
  - `JwtStrategy` (Passport) — waliduje token, sprawdza czy user aktywny w DB
- [x] `JwtAuthGuard` + `RolesGuard` + `@Roles()` decorator — `apps/api/src/common/`
- [x] Testy jednostkowe (11 testów) — `auth.service.spec.ts`, `roles.guard.spec.ts`
- [x] Testy integracyjne (11 testów) — `test/auth.e2e-spec.ts`: login, refresh, /me, logout, walidacja
- [x] Axios client z auto-refresh interceptorem — `apps/web/src/lib/api.ts` (kolejkowanie failedQueue)
- [x] Zustand auth store — `apps/web/src/store/auth.store.ts` (persist user, token in memory)
- [x] `useLogin` / `useLogout` hooks (TanStack Query) — `apps/web/src/hooks/useAuth.ts`
- [x] `PrivateRoute` z role-based redirect — `apps/web/src/router/PrivateRoute.tsx`
- [x] Strona logowania (`LoginPage`) — `apps/web/src/pages/auth/LoginPage.tsx`; Framer Motion, violet palette
- [x] `AuthInitializer` — proaktywnie odświeża access token przy ładowaniu strony; ref-guard zapobiega podwójnemu wywołaniu (React StrictMode)
- [x] Docker dev stack — `apps/api/Dockerfile.dev` + `apps/web/Dockerfile.dev`; `docker-compose.yml` rozszerzony o serwisy `api` (:3000) i `web` (:5173)
  - Volume mounty tylko na `src/` i `prisma/` → hot-reload bez rebuildu obrazu
  - Vite proxy kieruje na `http://api:3000` przez `VITE_API_TARGET`

### 1.2 — Użytkownicy ✅

- [x] `UsersModule` — `apps/api/src/modules/users/`
  - `UsersService`: findAll (paginacja, filtr po roli, wyszukiwarka), findOne, create, update, remove, linkParentStudent, unlinkParentStudent
  - `UsersController`: GET/POST/PATCH/DELETE `/users`, POST/DELETE `/users/:parentId/students/:studentId`
  - `GET /users/:id/stats` — statystyki nauczyciela (zajęcia, godziny, breakdown per miesiąc i grupę)
- [x] 19 testów jednostkowych — `users.service.spec.ts` (w tym 7 dla getTeacherStats)
- [x] 12 testów integracyjnych — `test/users.e2e-spec.ts`
- [x] Hooki — `useUsers`, `useUser`, `useCreateUser`, `useUpdateUser`, `useDeleteUser`, `useTeacherStats`
- [x] `UsersTable` — reużywalny komponent; ikona BarChart2 → profil ucznia lub statystyki nauczyciela
- [x] `TeachersPage` + `StudentsPage`
- [x] `TeacherProfilePage` (`/admin/teachers/:teacherId`) — filtr okresu (30d/90d/6m/rok szkolny/własny), karty summary, tabela miesięczna do rozliczeń, breakdown per grupę
- [x] `StudentProfilePage` (`/admin/students/:studentId`) — frekwencja z filtrem okresu

### 1.3 — Grupy ✅

- [x] `GroupsModule` — findAll, findOne, create, update, remove, addStudent (upsert), removeStudent (soft-delete)
- [x] 12 testów jednostkowych — `groups.service.spec.ts`
- [x] 10 testów integracyjnych — `test/groups.e2e-spec.ts`
- [x] Hooki — `useGroups`, `useGroup`, `useCreateGroup`, `useUpdateGroup`, `useDeleteGroup`, `useAddStudentToGroup`, `useRemoveStudentFromGroup`, `useAddGroupSchedule`, `useRemoveGroupSchedule`, `useGenerateClasses`
- [x] `GroupsPage` — siatka kart, wyszukiwarka, paginacja
- [x] `GroupDetailPage` — lista uczniów; sekcja "Zajęcia w kalendarzu" (rzeczywiste Class records); sekcja "Szablon harmonogramu" (GroupSchedule slots + generowanie zajęć na miesiąc)
- [x] `GroupFormModal`
- [x] `GroupSchedule` model — wzorce cykliczne (dayOfWeek, startTime, durationMin, pricePerClass); wiele slotów = wiele dni w tygodniu

### 1.4 — Zajęcia ✅

- [x] `ClassesModule`
  - CRUD + `updateStatus` + bulk create (`POST /classes/bulk` — **usunięty w 5.10**) + bulk delete (`DELETE /classes/batch/:batchId`)
  - `PATCH /classes/batch/:batchId` — bulk edit serii: title, description, teacherId, durationMin, meetLink; `scheduledAtTemplate` przesuwa wszystkie daty proporcjonalnie (dayShift + nowa godzina)
  - Auto-fallback: `Class.teacherId` null → nauczyciel dziedziczony z grupy (spójność z listą i statystykami)
  - `Class.groupId` nullable — zajęcia mogą być grupowe lub indywidualne (1:1)
  - `Class.studentId` — nowe pole dla zajęć 1:1; auto-tworzy attendance + payment przy tworzeniu
- [x] 12 testów jednostkowych — `classes.service.spec.ts`
- [x] 12 testów integracyjnych — `test/classes.e2e-spec.ts`
- [x] Hooki — `useClasses`, `useClass`, `useCreateClass`, `useUpdateClass`, `useUpdateClassStatus`, `useDeleteClass`, `useCreateBulkClasses`, `useDeleteBatch`, `useUpdateBatch`
- [x] `ClassesPage` — przełącznik Kalendarz/Lista; zajęcia cykliczne grupowane w sekcje batchId z bulk-delete; usunięty przycisk "Cyklicznie" (zastąpiony przez GroupSchedule workflow)
- [x] `ClassFormModal` — toggle "Dla grupy / Dla ucznia (1:1)" przy tworzeniu; toggle "Tylko te zajęcia / Całą serię" dla edycji zajęć z batchId
- [x] Przyciski statusu w liście: Zaplanowane → "Rozpocznij" → W trakcie → "Zakończ" → Zakończone

### 1.5 — Frekwencja ✅

- [x] `AttendanceModule` — `GET /attendance?classId`, `PATCH /attendance/bulk`, `GET /attendance/student/:id?from=&to=`
  - Auto-tworzy rekordy dla wszystkich aktywnych uczniów grupy przy pierwszym GET
  - Statystyki ogółem + per-grupę + historia; filtr po zakresie dat
  - Zapytanie stats uwzględnia klasy gdzie `teacherId` null → nauczyciel z grupy
- [x] 7 testów jednostkowych — `attendance.service.spec.ts`
- [x] Hooki — `useClassAttendance`, `useBulkUpdateAttendance`, `useStudentStats`
- [x] `AttendanceModal` — lista uczniów, 4 statusy (P/S/N/U), "ustaw wszystkich", licznik
- [x] `StudentProfilePage` — frekwencja z filtrem okresu (presety + własny zakres)

### 1.6 — Materiały ✅

- [x] `MaterialsModule` + `MinioService` — upload plików (stream przez API, nie presigned URL), linki zewnętrzne
  - `GET /materials/:id/file` — streaming przez API (MinIO `minio:9000` niedostępne z przeglądarki)
  - `POST /materials/:id/classes/:classId` — przypisuje do zajęć + automatycznie do grupy tych zajęć (cascade)
  - `POST /materials/:id/groups/:groupId`, `DELETE` odpowiedniki
- [x] `GroupMaterial` model (migracja `add_group_material`)
- [x] 10 testów jednostkowych — `materials.service.spec.ts`
- [x] Hooki — `useMaterials`, `useClassMaterials`, `useGroupMaterials`, `useUploadMaterial`, `useCreateLinkMaterial`, `useDeleteMaterial`, `useAssignMaterialToClass`, `useUnassignMaterialFromClass`, `useAssignMaterialToGroup`, `useUnassignMaterialFromGroup`
- [x] `MaterialsPage` — drag & drop upload, modal linku, biblioteka z filtrowaniem, paginacja, download (blob)
- [x] `MaterialsPanel` — reużywalny panel (upload, link, biblioteka, download, odepnij); używany w `ClassesPage` i `GroupDetailPage`

### 1.7 — Jakość i spójność danych ✅

- [x] Naprawiono bug: `getTeacherStats` pomijało klasy gdzie `Class.teacherId = null` (nauczyciel z grupy)
  - Zapytanie używa `OR: [{ teacherId }, { teacherId: null, group: { teacherId } }]`
  - Testy weryfikują strukturę WHERE, nie tylko logikę agregacji
- [x] Naprawiono bug: React StrictMode powodował podwójny refresh token → wylogowanie przy odświeżeniu strony
  - Fix: `refreshInitiated` ref w `AuthInitializer` blokuje drugie wywołanie
- [x] Uzupełniono `invalidateQueries` we wszystkich hookach mutacji:
  - `useBulkUpdateAttendance` → invaliduje `['attendance','student']`
  - Mutacje klas → invalidują `['users']` (statystyki nauczyciela) i `['attendance','student']`
  - `useUpdateGroup` → invaliduje `['classes']` (klasy osadzają dane grupy)
  - `useAddStudentToGroup` / `useRemoveStudentFromGroup` → invalidują `['users', studentId]`
  - `useAssignMaterialToClass` → invaliduje `['materials','group']` (cascade GroupMaterial)
  - `useUnassignMaterial*` → invalidują `['materials']`
- [x] 73 testy jednostkowe przechodzą (8 suite'ów) — *stan na koniec Fazy 1; aktualne liczby w sekcji „Stan testów" na końcu pliku*

**Cel Fazy 1:** Szkoła może działać operacyjnie — prowadzić zajęcia, zarządzać uczniami, zaznaczać obecność, zarządzać materiałami, rozliczać nauczycieli.

---

## Faza 2 — Płatności + Portal rodzica

### 2.0 — E2E (Playwright) ✅

- [x] `global.setup.ts` — seed DB (admin/teacher/student/group) + zapis storageState admina
- [x] `e2e/helpers/seed.js` — fixture'y przez Prisma (upsert, idempotentne)
- [x] `auth.spec.ts` — formularz logowania, błędne dane, redirect do /admin, ochrona tras, wylogowanie, sesja po reload
- [x] `classes.spec.ts` — lista zajęć, tworzenie klasy, zmiana statusu, modal obecności, toggle trybu grupowego/1:1
- [x] `registration.spec.ts` — rejestracja ucznia pełnoletniego (weryfikacja + login), blokada logowania przed weryfikacją, resend z banera, rejestracja rodzica + setup dziecka, login dziecka na `@academy.pl` (dodane w 3.6)
- [x] CI e2e job — postgres service, build API + start, build web + serve, wait-on, run Playwright, upload HTML report jako artifact
- **Stan: 19 testów E2E przechodzi** (auth + classes + registration)
- [ ] Testy E2E: proces płatności (mock bramki) — nadal niezrobione; wymaga mocka Stripe Checkout (redirect na zewnętrzną domenę)

### 2.1 — Płatności ✅

- [x] `PaymentsModule` — CRUD opłat (tworzenie pojedyncze + bulk dla grupy), statusy (PENDING/PAID/OVERDUE/REFUNDED/CANCELLED), paginacja, filtrowanie
- [x] Integracja Stripe Checkout — `POST /payments/:id/checkout` generuje sesję Stripe; webhook weryfikuje podpis i oznacza PAID
- [x] Ręczna zmiana statusu przez admina (Select w tabeli)
- [x] Auto-tworzenie płatności przy tworzeniu zajęć z ceną (dla grupy: wszyscy uczniowie; dla 1:1: pojedynczy uczeń)
- [x] Dashboard finansowy admina — karty statystyk (łącznie/zapłacone/zaległe/oczekujące), wykres słupkowy Recharts, tabela z paginacją, filtry
- [x] Strona płatności ucznia (`StudentPaymentsPage`) — podsumowanie pending/paid, tabela, przycisk Stripe Checkout
- [x] `PaymentFormModal` — tryb "dla ucznia" i "dla grupy (bulk)"
- [x] Hooki — `usePayments`, `usePaymentStats`, `useCreatePayment`, `useCreateBulkPayments`, `useUpdatePaymentStatus`, `useDeletePayment`, `useCheckoutPayment`
- [x] Fix bramki: `@IsUrl({ require_tld: false })` — localhost URL przechodzi walidację
- [x] Fix autoryzacji: `GET /payments` auto-filtruje po `req.user.id` dla STUDENT/PARENT; checkout sprawdza ownership
- [x] UX przepływu Stripe: redirect w tej samej zakładce (`window.location.href`), toast przed redirect, obsługa `?status=success|cancelled` po powrocie, `invalidateQueries` po 3s
- [x] Stripe CLI w Docker Compose (`stripe` service) — automatyczne forwarding webhooków na `http://api:3000/api/v1/payments/webhook/stripe`; `docker compose up -d` startuje cały stack w tym listener

### 2.2 — Portal ucznia ✅

- [x] `StudentLayout` — dedykowany sidebar z nawigacją ucznia (dashboard/zajęcia/frekwencja/grupy/materiały/płatności)
- [x] Dark/light mode toggle wspólny z AdminLayout (Zustand persist)
- [x] `StudentDashboardPage` — nadchodzące zajęcia (useQueries dla wielu grup), ring frekwencji SVG, stan płatności, przegląd grup
- [x] `StudentClassesPage` — zakładki Nadchodzące/Poprzednie/Wszystkie; multi-group fetch; link "Dołącz" do Meet
- [x] `StudentAttendancePage` — 4 karty statystyk, wykres per-grupę, historia
- [x] `StudentGroupsPage` — karty grup z language/level badge, nauczyciel, pojemność
- [x] `StudentMaterialsPage` — sekcje per-grupę, badge typu, download przez blob
- [x] `StudentPaymentsPage` — Stripe Checkout z poziomu portalu ucznia
- [x] `useStudentProfile` hook — `GET /users/:id` z danymi grup (reused across student pages)
- [x] Routing: `PrivateRoute allowedRoles=['STUDENT']` → StudentLayout → `/student/*`
- [x] API: `GET /users/:id`, `GET /classes`, `GET /attendance/student/:id`, `GET /groups/:id` otwarte dla STUDENT (z self-check)
- [x] Fix: zajęcia ucznia w wielu grupach — `useQueries` zamiast `useClasses({ groupId: groupIds[0] })`

### 2.3 — UX / Design ✅

- [x] Ciemny motyw (dark mode) — Tailwind `dark:` variant, klasa `dark` na `document.documentElement`; naprawia React portale (Dialog/Select/Popover)
- [x] Premium light mode — nowe `:root` CSS vars (oklch, violet-500 accent, off-white background)
- [x] Sun/Moon toggle w sidebarze z animacją obrotu (AnimatePresence)
- [x] Animacje przejść między stronami — `AnimatePresence initial={false}` + `key={location.key}`; brak migotania
- [x] Sidebar footer zawsze widoczny — `h-screen sticky top-0` na `<aside>`
- [x] Wszystkie modale zamienione z hardcoded `bg-gray-*` na semantyczne tokeny (`bg-muted`, `bg-card`, `border-border`)

### 2.4 — Uproszczenie modelu zajęć ✅

- [x] Usunięto przycisk "Cyklicznie" z ClassesPage — jeden spójny workflow: GroupSchedule → "Generuj zajęcia"
- [x] `GroupDetailPage` — "Zajęcia w kalendarzu" (Class records) oddzielone od "Szablon harmonogramu" (GroupSchedule)
- [x] Wskazówka UI: "Dwa terminy = 2x w tygodniu" przy pustym szablonie
- [x] Zajęcia 1:1 (`Class.groupId` nullable, `Class.studentId`) — migracja `add_individual_class_student`
- [x] `ClassFormModal` toggle "Dla grupy / Dla ucznia (1:1)" przy tworzeniu

**Cel Fazy 2:** Szkoła może działać operacyjnie finansowo. Uczniowie mają własny portal. Właściciel ma pełny wgląd.

---

## Faza 3 — Portal Rodzica + Typy Uczniów

### 3.1 — Model danych: uczeń pełnoletni vs. niepełnoletni ✅

- [x] Migracja: `User.isMinor: Boolean @default(false)` (`20260626083355_add_user_is_minor`)
- [x] Admin `UserFormModal` — typ konta przy tworzeniu (5-przyciskowy selector):
  - Nauczyciel / Uczeń pełnoletni / Uczeń niepełnoletni / Rodzic / Admin
  - Dla "Uczeń niepełnoletni": sekcja "Rodzic" — wybór istniejącego lub tworzenie nowego konta rodzica inline (jeden request = dwa konta + link)
- [x] `StudentLayout` ukrywa zakładkę "Płatności" gdy `user.isMinor = true`
- [x] API `POST /users` obsługuje `isMinor` + opcjonalne `parentData` / `existingParentId` (tworzy i linkuje rodzica w jednej transakcji)
- [x] `isMinor` w JWT response (`login`, `getMe`) + Zustand store + `AuthUser` interface
- [x] Testy jednostkowe: isMinor flag, linkowanie przez existingParentId, tworzenie nowego rodzica, konflikt emaila rodzica (99 testów łącznie *— stan na Fazę 3.1*)
- [x] CI fix: dummy `STRIPE_SECRET_KEY` w E2E job + `jest.mock('stripe')` w unit testach

### 3.2 — Portal rodzica ✅

- [x] `ParentLayout` — sidebar z listą dzieci, rozwijana nawigacja per-dziecko (Zajęcia/Frekwencja/Grupy/Materiały/Płatności)
- [x] `ParentDashboardPage` — karty dzieci z miniaturą płatności + nadchodzące zajęcia, klik przechodzi do widoku dziecka
- [x] `ParentChildClassesPage`, `ParentChildAttendancePage`, `ParentChildGroupsPage`, `ParentChildMaterialsPage`, `ParentChildPaymentsPage` — widoki per-dziecko
- [x] `ParentChildPaymentsPage` — Stripe Checkout z returnUrl `/parent/children/:id/payments?status=...`
- [x] API: PARENT role dodana do GET /users/:id, /classes, /groups/:id, /attendance/student/:id z weryfikacją parent-child
- [x] GET /payments dla PARENT — wymaga `studentId` dziecka w query, backend weryfikuje powiązanie
- [x] POST /payments/:id/checkout dla PARENT — weryfikacja przez powiązanie płatność→dziecko→rodzic
- [x] useParentProfile hook + useChildProfile hook
- [x] Fix: dashboard ucznia ukrywa sekcję płatności gdy `user.isMinor = true` (query disabled + sekcja ukryta)

### 3.3 — Administracja powiązań rodzic-dziecko ✅

- [x] `StudentProfilePage` (admin) — sekcja "Rodzic / Opiekun": wyświetla powiązanego rodzica z przyciskiem "Odłącz"; gdy brak — selektor istniejących rodziców + "Przypisz" (ostrzeżenie dla niepełnoletnich bez opiekuna)
- [x] `UsersTable` — kolumna "Rodzic" (tylko dla uczniów): badge z imieniem rodzica, "Brak rodzica" (amber) dla niepełnoletnich bez opiekuna, "Pełnoletni" dla dorosłych
- [x] `StudentsPage` / `UsersTable` — filtr toggle "Tylko niepełnoletni"
- [x] Backend: `findAll` zwraca relację `asStudent.parent`; filtr `isMinor` w `UserQueryDto` (`@Transform` + `@IsBoolean` — odrzuca nieprawidłowe wartości)
- [x] Hooki `useLinkParentStudent` / `useUnlinkParentStudent` (invalidacja `['users']`); endpointy link/unlink istniały od 3.1
- [x] Zweryfikowane na żywo (Playwright): filtr, badge, przypisanie i odłączenie rodzica z reaktywną aktualizacją

---

### 3.4 — Strona glowna (Landing Page) ✅

- [x] `LandingPage.tsx` — nowoczesny, ciemny landing page dla prywatnej szkoly jezykowej online
- [x] Hero z animowanym naglowkiem (rotating language + blur reveal) i floating bubbles
- [x] Sekcja statystyk (500+ uczniow, 8 językow, 4 lata, 97% poleca)
- [x] "Jak to dziala" — 3 kroki z ikonami i stagger reveal
- [x] Bento features — 4 kafle (male grupy z obrazem, elastyczne godziny, nagrania, materialy z obrazem)
- [x] Marquee z jezykami (jeden na strone)
- [x] Opinie uczniow — 3 karty z awatarami i ocenami
- [x] FAQ — accordion z AnimatePresence
- [x] CTA section z linkiem do `/login`
- [x] Footer z nawigacja i danymi kontaktowymi
- [x] Route `/` → `LandingPage` w `App.tsx`
- [x] Responsywnosc (hamburger menu, mobile collapse dla wszystkich sekcji)
- [x] prefers-reduced-motion support przez `useReducedMotion`

---

### 3.5 — Logowanie i obserwowalność backendu ✅

- [x] `RequestLoggerMiddleware` (`common/middleware/`) — globalny access-log każdego żądania HTTP
  - Loguje na `res.on('finish')`: metoda, URL, status, czas (ms), użytkownik (`email [ROLE]` lub `anon`)
  - Poziom dopasowany do statusu: `LOG` (2xx) / `WARN` (4xx) / `ERROR` (5xx)
  - Middleware działa PRZED guardami → łapie też odrzucenia auth (401/403), czego interceptor by nie zobaczył
  - Rejestracja globalna w `AppModule` przez `configure(consumer)` z `forRoutes({ path: '*path', method: RequestMethod.ALL })`
- [x] `AllExceptionsFilter` (`common/filters/`) — globalny filtr wyjątków
  - Loguje pełny stack trace dla błędów 5xx (nieobsłużone wyjątki) — wskazuje plik:linię źródła błędu
  - Rozszerza `BaseExceptionFilter` i deleguje do `super.catch()` → NIE zmienia kształtu odpowiedzi (zero ryzyka dla frontendu i e2e)
  - Rejestracja w `main.ts` z wstrzykniętym `httpAdapter` (`app.get(HttpAdapterHost)`)
- [x] Bugfix (wyłapany przez logi): `GET /payments/stats?from=<niepoprawna_data>` zwracał 500 zamiast 400
  - Endpoint przyjmował query przez inline typ zamiast klasy DTO → ValidationPipe nie walidował wejścia
  - Fix: `QueryStatsDto` z `@IsDateString()` na `from`/`to`; kontroler i serwis używają DTO
- [x] Bugfix: weryfikacja emaila zawieszała się na „Weryfikacja..." mimo 200 z backendu
  - Przyczyna: `useVerifyEmail` było mutacją wołaną w `useEffect`; React 19 StrictMode gubił obserwatora mutacji przy remoncie
  - Fix: zamiana mutacji na `useQuery` keszowany po `['verify-email', token]` (przeżywa podwójny mount); nawigacja przez efekt na `isSuccess`
  - Zweryfikowane na żywo (Playwright): sukces natychmiast → redirect do `/login` po 2s, backend trafiony raz

---

### 3.6 — Rejestracja publiczna, weryfikacja email i onboarding dziecka ✅

> Uzupełnione wstecznie 2026-07-31 podczas audytu — funkcjonalność była zaimplementowana i pokryta testami, ale nie miała wpisu w ROADMAP (wcześniej wspominana tylko mimochodem jako bugfix w 3.5).

- [x] Migracja `20260626120000_add_email_verification` — `emailVerified`, `emailVerificationToken` (unique), `emailVerificationExpiry`
- [x] `POST /auth/register` — samodzielna rejestracja; `accountType: 'student' | 'parent'` mapowany na rolę STUDENT/PARENT (admina i nauczyciela zakłada wyłącznie admin)
  - Token weryfikacyjny 32B hex, ważny 24 h; konto powstaje z `emailVerified: false`
  - Konflikt emaila → `ConflictException('EMAIL_TAKEN')`
- [x] `GET /auth/verify-email?token=` + `POST /auth/resend-verification` (brak enumeracji — zawsze `{ message: 'ok' }`)
- [x] **Login blokowany przed weryfikacją** — warunek `!emailVerified && !isMinor`; niepełnoletni są wyłączeni, bo `@academy.pl` to nie skrzynka
- [x] `POST /auth/setup-child` — rodzic zakłada konto dziecka po rejestracji
  - Login generowany automatycznie na domenie `CHILD_EMAIL_DOMAIN` (domyślnie `@academy.pl`), `isMinor: true`, `emailVerified: true` z automatu
  - Limit: jedno dziecko na rodzica (`CHILD_ALREADY_SET`) — do rozszerzenia gdy pojawi się case rodzeństwa
  - Dane logowania dziecka lecą mailem do RODZICA (`sendChildCredentials`)
- [x] **Mail do admina o nowej rejestracji** (`sendAdminNewRegistration`) — wysyłany gdy ustawiony `ADMIN_EMAIL`
- [x] Frontend: `RegisterPage`, `VerifyEmailPage`, `ParentSetupPage` (trasy publiczne), `useRegister` hook, baner „zweryfikuj email" z resendem na loginie
- [x] Testy: 42 jednostkowe frontendu (Vitest) + E2E `registration.spec.ts`

---

## Faza 4 — Rozszerzenia

### 4.1 — Powiadomienia email (uczeń pełnoletni + rodzic) ✅

- [x] `NotificationsService` (`modules/notifications/`) — centralizuje powiadomienia; deps Prisma + Mail (oba `@Global`)
- [x] **Routing odbiorcy:** niepełnoletni → email RODZICA (login dziecka @academy.pl to nie skrzynka), pełnoletni → własny adres. Helper `resolveRecipient`
- [x] Metody event-driven NIGDY nie rzucają wyjątku do wywołującego (błąd maila nie psuje logiki biznesowej)
- [x] **Potwierdzenie płatności** — webhook Stripe (`checkout.session.completed`) + ręczne oznaczenie PAID
- [x] **Nieobecność** — przy zapisie `ABSENT` w `attendance.bulkUpdate`; flaga `Attendance.absenceNotifiedAt` (idempotencja, reset przy zmianie statusu)
- [x] **Zaległość płatności** — w cronie `markOverdue` (pobiera przed update, powiadamia nowo zaległe)
- [x] **Przypomnienie o zajęciach (~30 min)** — cron co 5 min; flaga `Class.reminderSentAt`; uczniowie grupy + zajęcia 1:1
- [x] **Przypomnienie o płatności (termin <= 3 dni)** — cron dzienny; flaga `Payment.reminderSentAt`
- [x] **Dane logowania dziecka** — mail do rodzica po `setup-child`
- [x] **Reset hasła** — migracja (`passwordResetToken/Expiry`), endpointy `POST /auth/forgot-password` + `/auth/reset-password` (token 1h, unieważnia sesje, brak enumeracji emaili), szablon maila, frontend `ForgotPasswordPage` + `ResetPasswordPage` + link na loginie
  - **Reset hasła dziecka:** gdy login należy do niepełnoletniego (`@academy.pl` = nie skrzynka), link resetu idzie na email RODZICA (z kontekstem `forChildName`); token siedzi na koncie dziecka, więc resetuje hasło dziecka. Bez powiązanego rodzica — brak wysyłki
- [x] 3 nowe szablony HTML (zaległość, dane dziecka, reset) spójne z `baseLayout`
- [x] Testy: 14 nowych (routing odbiorcy, crony, reset hasła); zweryfikowane na żywo (reset end-to-end, potwierdzenie płatności, strony resetu)
- [x] **Powiadomienie admina o nowej rejestracji** — `sendAdminNewRegistration` na `ADMIN_EMAIL` (zaimplementowane w 3.6). To jedyny kanał admina i na razie wystarcza
- **Finansowe alerty dla admina — świadomie pominięte** (decyzja 2026-07-31). Rozważane były: nieudana płatność, narastające zaległości, dzienny digest. Brak realnego case'u — admin widzi te dane w panelu (`/admin/payments` + statystyki), a alert bez konkretnej akcji do podjęcia to tylko szum. Do rewizji dopiero przy skali, w której przeglądanie panelu przestanie wystarczać

### 4.2 — Powiadomienia in-app (dzwonek w navbarze) ✅

- [x] Moduł `notifications` (REST + polling co 45 s), dzwonek z licznikiem nieprzeczytanych w layoutach admina/ucznia/rodzica, panel z listą i „oznacz wszystkie"
- [x] **Podział odpowiedzialności** (po merge z 4.1): `InAppNotificationsService` = zapis/odczyt wierszy `Notification` (`create`/`createMany`/`notifyStudents`/`findAll`/`unreadCount`/`markRead`/`markAllRead`), `NotificationsService` = orkiestrator zdarzeń ucznia wołający OBA kanały (e-mail + in-app)
- [x] `NotificationsController` (GET `/notifications`, GET `/unread-count`, PATCH `/:id/read`, PATCH `/read-all`) scoped do zalogowanego usera przez `JwtAuthGuard`
- [x] Model `Notification` już w schemacie (z Fazy 0)
- [x] Triggery: `CLASS_CANCELLED` (anulowanie zajęć), `ATTENDANCE_ALERT` (nieobecność), `PAYMENT_REMINDER` (nowa płatność + zaległość + zbliżający się termin z crona), `CLASS_REMINDER` (cron co 5 min, ~30 min przed zajęciami)
- [x] `notifyStudents` powiadamia ucznia ORAZ powiązanych rodziców (dzwonek rodzica dostaje zdarzenia dziecka)
- [x] Zapis in-app jest niezależny od dostarczalności maila — niepełnoletni bez powiązanego rodzica i tak dostaje wpis in-app
- [x] Front: `useNotifications` (TanStack Query, polling licznika + invalidacja), `NotificationBell` (base-ui Popover, ikony/kolory per typ, relatywny czas)
- [x] Testy: jednostkowe `InAppNotificationsService` + `NotificationsService`; live (curl + Playwright): dzwonek + badge + panel + mark-all-read, triggery płatności i anulowania zajęć zweryfikowane end-to-end

### 4.3 — Raporty (eksport XLSX) ✅

- [x] Moduł `reports` (`modules/reports/`) — endpointy **ADMIN-only** generujące pliki Excel (exceljs)
- [x] `GET /reports/payments` — płatności z filtrami (status, grupa, zakres dat) + podsumowanie kwot wg statusu (RAZEM / Zapłacone / Zaległe / Oczekujące)
- [x] `GET /reports/attendance` — frekwencja per uczeń (grupa, zakres dat); % = (obecny + spóźniony) / razem
- [x] `GET /reports/students` — użytkownicy (rola, wiek, szukaj) z powiązaniem rodzic-dziecko
- [x] Wspólny builder `xlsx-builder.ts` — blok tytułowy, opis zastosowanych filtrów, nagłówek (biały na fioletowym, zamrożony), format walutowy/dat/procent, kolor tła statusu, wiersze podsumowania, auto-szerokość kolumn
- [x] DTO z walidacją (zły `from`/`to` → 400, brak admina → 401/403) — analogicznie do `QueryStatsDto`
- [x] Frontend: `ReportsPage` (3 karty z filtrami + „Generuj XLSX"), hook `useReportDownload` (pobranie blob + nazwa z `Content-Disposition`), trasa `/admin/reports` + link „Raporty" w nawigacji admina
- [x] Testy jednostkowe serwisu (4): agregacja płatności/frekwencji, mapowanie ról/wieku/rodzica, przełożenie filtrów na zapytanie Prisma
- [x] Zweryfikowane na żywo: curl (200 + XLSX, 400 zły date, 401 bez auth) oraz Playwright (render 3 kart + realne pobranie pliku)

### 4.4 — Date-picker (shadcn/react-day-picker) ✅

- [x] `DatePicker` (`components/ui/date-picker.tsx`) + `calendar.tsx` + `popover.tsx` — zastępuje natywne `<input type="date">`
- [x] Wdrożony w `ClassFormModal`, `PaymentFormModal`, `GroupDetailPage`, `StudentProfilePage`, `TeacherProfilePage`, `ReportsPage`
- [x] Fix: kalendarz renderowany w portalu (Popover) nie rozpycha już formularza po otwarciu

### ⚠ Znane luki (wykryte w audycie 2026-07-31)

- [x] ~~**Portal nauczyciela — NIE ISTNIEJE**~~ — zamknięte 2026-07-31, patrz Faza 5
- [x] ~~Testy E2E procesu płatności (z 2.0)~~ — zamknięte 2026-07-31: `e2e/payments.spec.ts` (4 testy). Dane zakłada API, bo formularz używa DatePickera w popoverze, a celem jest proces płatniczy, nie obsługa kalendarza. **Test wykrył realny defekt**: Select statusu pokazywał `PAID` zamiast `Zapłacone` — ten sam błąd `@base-ui Select.Value`, który naprawiono wcześniej w `ReportsPage`. Sam redirect do Stripe pozostaje poza pokryciem (zewnętrzna domena)
- [~] Testy jednostkowe frontendu: **65 testów w 6 plikach** (było 42 w 4). Dodane `PaymentsPage` (12 — arytmetyka kwot na wykresie, filtr, `confirm` przy usuwaniu, powrót ze Stripe) i `TeacherClassesPage` (11 — podział na zakładki, przejścia statusów, zajęcia odwołane). Nadal bez pokrycia: panele grup, materiałów, użytkowników oraz dashboardy ucznia i rodzica
- [x] ~~Testy frontendu poza obowiązkowym flow~~ — naprawione 2026-07-31: `npm test` w `apps/web` dodany jako krok 5 w `CLAUDE.md`. Przy okazji poprawiony skrypt, który uruchamiał Vitest w trybie **watch** (`vitest` zamiast `vitest run`) — dlatego lokalnie nikt go nie wołał, bo wieszał terminal. CI łapało te testy od początku (`npx vitest run`), więc realny koszt był taki, że o awarii dowiadywano się dopiero po pushu
- [x] ~~Testy integracyjne API nie są uruchamiane w CI~~ — naprawione 2026-07-31 (job `api`, krok „Integration tests"). **Przy okazji okazało się, że były zepsute: 38 z 45 failowało.** Regresja z Fazy 3.6 — login zaczął odrzucać konta z `emailVerified: false`, a testy tworzą userów bezpośrednio przez Prisma z domyślnym `false`, więc `beforeAll` nie dostawał tokenu i cały suite leciał na 401. Nikt tego nie zauważył, bo testy nie były ani we flow, ani w CI. Dodatkowo naprawiona idempotencja `users.e2e-spec` (cleanup pomijał `delete.me@` i `parent.link@`, więc drugie uruchomienie na tej samej bazie padało na unique(email))
- [x] ~~CI nie odpalało się na feature branchach~~ — naprawione 2026-07-31: trigger `push: branches: ["**"]` + `concurrency` z `cancel-in-progress`. Wcześniej `on.push` był ograniczony do `main`, więc pushe na branche nie uruchamiały **niczego** aż do otwarcia PR
- [x] ~~Brak warstwy wymuszającej flow~~ — dodany `.githooks/pre-push` (kroki 1-6, bez E2E i integracyjnych, które wymagają Dockera); aktywowany automatycznie przez `prepare` → `core.hooksPath`
- [x] ~~Branch protection niedostępne~~ — zamknięte 2026-07-31: repo upublicznione, ochrona `main` włączona (szczegóły w Fazie 0). Odblokowało też darmowe dla repo publicznych: **secret scanning + push protection** (GitHub blokuje push zawierający sekret) oraz **Dependabot alerts + automated security fixes**. Minuty Actions przestały być limitowane, więc CI na każdym pushu nic nie kosztuje
- [x] **Podatności zależności — 12 → 6** (2026-07-31). Naprawione przez celowe podniesienie dwóch bezpośrednich zależności (`@nestjs/platform-express` 11.1.27→11.1.28, `vite` 8.1.0→8.2.0) i `npm update` trzech tranzytywnych. Zamknięte: **multer** (DoS przy uploadzie — jedyna podatność na ścieżce przyjmującej dane od użytkownika), **postcss** (path traversal), **fast-xml-parser** (przez `minio`, też runtime), **js-yaml**, **fast-uri**
  - ⚠ `npm audit fix` jest tu **szkodliwe** — podbija liczbę podatności z 12 do 32 (kaskada przez `brace-expansion`). Nie używać; podnosić zależności celowo
  - Po scaleniu 4.3 doszedł `uuid@8.3.2` (moderate) — zapinowany przez `exceljs@4.4.0` (najnowszy), więc bez podniesienia `exceljs` nie da się go ruszyć; dotyczy generowania plików po stronie serwera
  - **Druga tura (2026-07-31): 8 → 5.** `npm update` domknął `@hono/node-server` (przez CLI `shadcn`) i `esbuild` → 0.28.1. Zamknęło to PR-y Dependabota #7 i #11
  - **Pozostałe 3, świadomie nienaprawione**, wszystkie poza ścieżką produkcyjną: `react-router` (tryb RSC, którego SPA nie używa; łatka dopiero w v8, a `react-router-dom` nie ma linii 8.x — wymaga migracji majora), `brace-expansion` (dev-tooling; w drzewie 3 równoległe majory, `npm update` wywołuje kaskadę do 32 podatności), `uuid` (zapinowany przez `exceljs`)
- [x] Higiena sekretów zweryfikowana przed upublicznieniem (2026-07-31): `.env` nigdy nie był w historii, brak kluczy Stripe/Resend w commitach, brak plików `.pem`/`.key`, `.env.example` zawiera wyłącznie placeholdery

---

## Faza 5 — Portal nauczyciela i bezpieczeństwo

### 5.1 — Layout, zajęcia i rozliczenie godzin ✅

Zamyka najpoważniejszą lukę z audytu: `/teacher` był placeholderem `<div>Teacher Dashboard — WIP</div>`, więc jedna z trzech ról produktowych nie miała UI mimo gotowego backendu.

**Backend — scoping (bezpieczeństwo):**
- [x] `GET /classes` **nie filtrował po nauczycielu w ogóle** — `findAll` przyjmował tylko `groupId`/`studentId`/`status`, więc portal pokazywałby cudze zajęcia. Dodany `teacherId` w `ClassQueryDto` + gałąź `OR` w `where`
- [x] Gałąź `OR: [{ teacherId }, { teacherId: null, group: { teacherId } }]` — ten sam wzorzec co `getTeacherStats`; bez niej nauczyciel nie zobaczyłby zajęć odziedziczonych po grupie (`Class.teacherId` bywa null)
- [x] Kontroler **nadpisuje** `teacherId` z query wartością `req.user.id` dla roli TEACHER — filtra nie da się obejść parametrem w URL-u
- [x] `GET /users/:id/stats` otwarte dla TEACHER z self-checkiem (`ForbiddenException` przy cudzym id); wcześniej całe `UsersController` było ADMIN-only
- [x] 3 testy jednostkowe weryfikujące strukturę `WHERE` (gałęzie OR, łączenie z innymi filtrami, brak scope'u bez `teacherId`)

**Frontend:**
- [x] `TeacherLayout` — sidebar w konwencji pozostałych layoutów, z dzwonkiem powiadomień i przełącznikiem motywu
- [x] `TeacherDashboardPage` — zajęcia na dziś, najbliższe 5, skrót statystyk z 30 dni
- [x] `TeacherClassesPage` — zakładki Nadchodzące/Poprzednie/Wszystkie, przyciski „Rozpocznij"/„Zakończ", modal obecności (reużyty `AttendanceModal`), link do Meet
- [x] `TeacherStatsPage` — rozliczenie godzin z filtrem okresu, rozbicie miesięczne i na grupy
- [x] Routing `/teacher/*` zamiast placeholdera; redirect po logowaniu (`TEACHER → /teacher`) już istniał

**Naprawiony przy okazji:** `AnimatePresence` bez `mode="wait"` montował nowy widok, zanim stary zniknął — przez moment renderowały się **dwie kopie strony**. Wykrył to niestabilny test E2E; naprawiona przyczyna, nie test. **Ten sam wzorzec jest nadal w `AdminLayout`, `StudentLayout` i `ParentLayout`** — do poprawy osobno.

- [x] 5 testów E2E (`e2e/teacher.spec.ts`): redirect po logowaniu, nawigacja, lista zajęć, rozliczenie godzin, brak dostępu do panelu admina. Stabilność potwierdzona trzema przebiegami
- [x] Zweryfikowane na żywo (curl): nauczyciel widzi 39 zajęć, admin 66; podanie cudzego `teacherId` w URL nie zmienia wyniku; własne statystyki 200, cudze 403

**Do zrobienia dalej:** widok materiałów i listy uczniów grupy w portalu nauczyciela (backend gotowy po 5.2–5.3).

### 5.2 — Kontrola dostępu w warstwie odczytu ✅

Audyt przy okazji portalu nauczyciela wykazał, że `@Roles()` przepuszczał **rolę**, ale nikt nie sprawdzał, **czyj** jest zasób.

**Co przeciekało (potwierdzone realnymi żądaniami, nie teorią):**
- `GET /groups/:id` → uczeń pobierał **dowolną** grupę razem z imionami, nazwiskami i **e-mailami** jej uczniów (dane osobowe)
- `GET /classes` → uczeń i rodzic dostawali **harmonogram całej szkoły** (69 z 69 zajęć)
- `GET /materials/group/:id` → materiały dowolnej grupy

**Rozwiązanie:** `AccessControlService` (`common/access/`, `@Global` jak Prisma) — jedno miejsce odpowiadające na pytanie „do czyich danych ten użytkownik ma prawo zajrzeć", zamiast kopiowania self-checków do kolejnych kontrolerów.
- `getAccessibleGroupIds` — `null` dla admina (bez ograniczeń), celowo różne od `[]` („żadne")
- `assertCanReadGroup` — rzuca 403; nauczyciel prowadzący pojedyncze zajęcia grupy też ma dostęp, choć nie jest do niej przypisany
- `GET /classes` dla ucznia/rodzica: `AND` z `OR: [groupId in …, studentId in …]` — **zajęcia 1:1 nie mają `groupId`**, więc sam filtr po grupach by je zgubił
- Warunki przeniesione z `OR` na `AND`, żeby scope nauczyciela i ucznia się nie nadpisywały
- `GET /groups` zawężone dla nauczyciela (nadpisanie `teacherId` z query)

**Naprawiony przy okazji bug funkcjonalny:** `GET /materials/group/:id` nie miał roli `PARENT`, choć portal rodzica woła ten endpoint od Fazy 3.2 — zakładka „Materiały" dziecka zwracała 403.

- [x] 13 testów jednostkowych `AccessControlService` + 3 na strukturę `WHERE` w `classes`
- [x] 7 testów E2E (`e2e/access-control.spec.ts`) — cudze zasoby zwracają 403, własne 200, `teacherId` z URL-a nie zmienia widoczności
- [x] Zweryfikowane na żywo dla wszystkich ról: uczeń (własna grupa 200 / cudza 403, zajęcia 55 z 70), rodzic (grupa i materiały dziecka 200, cudza 403, zajęcia 43 z 70), nauczyciel (1 grupa z 3, 42 zajęcia z 70), admin bez zmian
- [x] Sprawdzone, że uczeń nie stracił zajęć 1:1 (utworzone i zweryfikowane na żywo)

### 5.3 — Kontrola dostępu: zapis i materiały ✅

Pytanie „czy jest już szczelne?" skłoniło do przeglądu **wszystkich** endpointów dostępnych dla ról nie-admin. 5.2 naprawiła trzy miejsca, do których doprowadził pierwszy trop; ten przegląd znalazł kolejne — w tym **operacje zapisu**, groźniejsze od odczytu, bo mają skutki uboczne.

**Zapis (najpoważniejsze):**
- [x] `PATCH /classes/:id/status` — nauczyciel mógł **odwołać cudze zajęcia**, co dodatkowo rozsyłało powiadomienia uczniom obcej grupy
- [x] `PATCH /attendance/bulk` — mógł zapisać frekwencję na cudzych zajęciach (oznaczenie nieobecności wysyła mail i powiadomienie)

**Odczyt:**
- [x] `GET /payments/:id` — uczeń widział **cudzą płatność** (kwota, opis, dane). Lista miała self-check od 2.1, pojedyncza płatność nie
- [x] `GET /payments` — **nauczyciel widział finanse całej szkoły**; rola `TEACHER` usunięta z płatności (brak przypadku użycia, zasada najmniejszych uprawnień)
- [x] `GET /materials`, `/materials/:id`, `/materials/:id/file` — dostęp do dowolnego materiału i pobranie pliku; biblioteka filtrowana przez grupy / zajęcia / własne wgranie (nauczyciel). *Filtr `isPublic` usunięty w 5.10*
- [x] `GET /materials/class/:classId`, `GET /classes/:id`, `GET /attendance?classId` — scope zajęć

`AccessControlService` rozszerzony o `assertCanAccessClass` (używane też przy zapisie), `assertCanReadMaterial` i `getAccessibleClassIds`.

- [x] 24 testy jednostkowe serwisu (było 13)
- [x] 13 testów E2E (było 7) — osobno dla zapisu i odczytu
- [x] Zweryfikowane na żywo: wszystkie osiem dziur zwraca 403, a własne zasoby nadal 200 (nauczyciel: własne zajęcia i frekwencja, uczeń: 7 materiałów, 2 płatności, własna płatność po `id`)

### 5.4 — Security review całego API ✅

Systematyczny przegląd `apps/api/src` (nie diff — audyt na czystym `main`), zamiast podążania za pojedynczym tropem jak w 5.2–5.3.

**Znaleziony 1 problem, naprawiony:**
- [x] **Fail-open weryfikacji webhooka Stripe** — `process.env.STRIPE_WEBHOOK_SECRET ?? ''`. Bez ustawionej zmiennej podpis byłby weryfikowany **kluczem pustym**, możliwym do odtworzenia przez każdego → dowolna płatność do oznaczenia jako `PAID` bez przepływu pieniędzy. Zamienione na `config.getOrThrow()` (ten sam wzorzec co `JWT_SECRET`); przy okazji tak samo dla `STRIPE_SECRET_KEY`. Test jednostkowy pilnuje, że oba idą przez `getOrThrow`

**Sprawdzone, bez zastrzeżeń:** eskalacja uprawnień (`PATCH/DELETE /users/:id` są ADMIN-only, brak możliwości zmiany własnej roli) · rola czytana **z bazy** przy każdym żądaniu, nie z payloadu JWT (degradacja i dezaktywacja działają natychmiast) · rotacja refresh tokenów (64B losowe, jednorazowe) · reset hasła (token 32B, 1 h, kasuje wszystkie sesje, brak enumeracji e-maili) · cookie `httpOnly`/`sameSite`/`secure` · CORS na konkretny origin · kwota checkoutu brana z bazy, nie z żądania · replay webhooka idempotentny · ~~`fileKey` nigdy z parametru żądania~~ (nieprawda, patrz 5.12) · `Content-Disposition: attachment` blokuje XSS z uploadu · `passwordHash` poza wszystkimi `select` · brak `$queryRaw`

**Świadomie nieraportowane:** open redirect przez `returnUrl` (ofiarą może być tylko sam wywołujący), `Content-Type` z klienta (zneutralizowany przez `attachment`), warunkowe sprawdzanie wygaśnięcia tokenu resetu (stan nieosiągalny — oba pola zawsze ustawiane razem).

**Poza zakresem:** infrastruktura (MinIO, sieć Dockera), zależności third-party (Dependabot), rate limiting i DoS.

### 5.5 — Utwardzenie pod produkcję ✅

Cztery pozycje wskazane po security review jako „potrzebne przed publikacją", nie będące podatnościami w kodzie, ale realnym ryzykiem na produkcji.

- [x] **Rate limiting na endpointach auth** (`@nestjs/throttler`). Guard **nie jest globalny** — celuje tylko w auth, żeby nie dławić normalnego korzystania z aplikacji. Dwie niezależne pule:
  - `auth` (10/min) — `login`, `reset-password`: brute force hasła i zgadywanie tokenu
  - `mail` (3/min) — `register`, `resend-verification`, `forgot-password`: bez tego endpoint działa jak **otwarty relay** na cudze adresy przez nasze konto Resend
  - Zweryfikowane na żywo: przy limicie 2/min trzecie żądanie dostaje `429`, a pule działają niezależnie od siebie
  - `AUTH_THROTTLE_LIMIT` / `MAIL_THROTTLE_LIMIT` podniesione do 1000 w `docker-compose.yml` i w jobie E2E — zestaw testów loguje się kilkanaście razy z jednego IP. **Produkcja nie ustawia tych zmiennych** i zostaje przy wartościach z kodu
- [x] **Domyślne hasła infrastruktury usunięte** — `${POSTGRES_PASSWORD:-academy}` i `${MINIO_ROOT_PASSWORD:-minioadmin}` zamienione na `:?`. Dokładnie ten sam wzorzec fail-open co przy sekrecie Stripe (5.4): brak zmiennej cicho podstawiał znane hasło. Teraz compose odmawia startu z czytelnym komunikatem — zweryfikowane przez tymczasowe usunięcie zmiennej z `.env`
- [x] **E-maile znikają z logów** — `RequestLoggerMiddleware` logował adres użytkownika przy każdym żądaniu. Zamienione na `id`: do diagnostyki wystarcza, a logi wędrują dalej niż baza
- [x] **Nagłówki bezpieczeństwa** (`helmet`) — `X-Frame-Options`, `nosniff`, HSTS potwierdzone na żywo. `nosniff` domyka wektor uploadu, który dotąd trzymał się wyłącznie na `Content-Disposition`. CSP wyłączone: API zwraca JSON i pliki, nie HTML

**Pozostaje przed publikacją** (poza zakresem tej zmiany): porty `5432`/`6379`/`9000`/`9001` są mapowane na hosta — w dev wygodne, na produkcji baza, Redis i storage nie powinny być publiczne; sekrety w GitHub Actions; kopie zapasowe i szyfrowanie w spoczynku; przegląd frontendu.

### 5.6 — Portal nauczyciela: grupy i materiały ✅

Domyka rolę nauczyciela. Backend był gotowy po 5.2–5.3 (scoping `GET /groups`, `assertCanReadGroup`, `GET /materials/group/:id` z rolą TEACHER), więc doszła wyłącznie warstwa UI.

- [x] `TeacherGroupsPage` — karty grup prowadzonych przez zalogowanego nauczyciela: liczba uczniów wobec limitu, język i poziom, harmonogram
- [x] `TeacherGroupDetailPage` — lista uczniów z danymi kontaktowymi, harmonogram z nazwami dni, materiały grupy
- [x] **Reużyty `MaterialsPanel`** zamiast pisania własnego — nauczyciel ma uprawnienia do uploadu i przypinania materiałów (`@Roles(ADMIN, TEACHER)`), więc dostaje pełną funkcjonalność bez duplikowania kodu
- [x] Trasy `/teacher/groups` i `/teacher/groups/:groupId` + pozycja w nawigacji
- [x] Strona pokazuje czytelny komunikat, gdy backend odmówi dostępu (403 na cudzą grupę), zamiast pustego szkieletu
- [x] 7 testów jednostkowych (`TeacherGroupDetailPage`) + 2 E2E
- [x] Zweryfikowane realnym żądaniem per rola (zgodnie z regułą 8 z `CLAUDE.md`): nauczyciel widzi 1 grupę z 3, własna grupa i jej materiały 200, cudza grupa i jej materiały **403**

### 5.7 — Automatyczne linki Google Meet ✅

**Uwaga: połowa tej funkcji już istniała.** `Class.meetLink` był w modelu od Fazy 1, a przycisk „Dołącz" renderował się we wszystkich czterech portalach (nauczyciel, uczeń — `SCHEDULED` i `ONGOING`, rodzic — `SCHEDULED`, admin). Brakowało wyłącznie **automatycznego generowania** — link wpisywał ręcznie admin.

- [x] `GoogleCalendarService` (`modules/google/`, `@Global`) — OAuth2 + refresh token. Meet nie pozwala zbudować linku z identyfikatora; jedyna droga to wydarzenie w Kalendarzu z `conferenceData`, skąd Google odsyła `hangoutLink`. **Service account nie zadziała** bez Workspace z domain-wide delegation
- [x] Integracja **opcjonalna i domyślnie wyłączona** (`GOOGLE_CALENDAR_ENABLED`). Dopiero po włączeniu wymagany jest komplet sekretów przez `getOrThrow` — połowicznie skonfigurowana integracja ma zatrzymać start, a nie „prawie działać"
- [x] Ręcznie wpisany link ma **pierwszeństwo** — admin może wskazać Zoom albo stały pokój
- [x] `createMeetLink` **nigdy nie rzuca**: gdy Google odmówi, zajęcia powstają bez linku, a błąd trafia do logów. Brak linku nie może zablokować utworzenia lekcji
- [x] Działa dla zajęć pojedynczych i całych serii (`POST /classes/bulk` — *endpoint usunięty w 5.10*) — każde zajęcia dostają własne spotkanie
- [x] 9 testów jednostkowych + instrukcja konfiguracji w `docs/GOOGLE_MEET.md`

⚠ **Niezweryfikowane na żywo:** brak credentials Google, więc prawdziwe wywołanie do Calendar API nie zostało wykonane. Przetestowane jest wszystko poza nim: zachowanie z wyłączoną integracją (na żywo — zajęcia powstają, aplikacja startuje), pierwszeństwo ręcznego linku (na żywo), oraz kształt żądania, obsługa błędów i wymóg sekretów (testy z zamockowanym `googleapis`). **Pierwsze włączenie wymaga sprawdzenia, czy Google faktycznie zwraca `hangoutLink`.**

### 5.8 — Meet: pełny cykl życia ✅

Analiza flow tworzenia zajęć wykazała, że 5.7 pokryła **niewłaściwe ścieżki**: integracja działała dla zajęć pojedynczych (żywa ścieżka) i `bulk` (**martwa** — `RecurringClassModal` nie jest podpięty do żadnej strony od Fazy 2.4), a **pomijała generowanie z harmonogramu** — czyli sposób, w jaki powstaje większość zajęć.

- [x] Migracja `add_class_google_event_id` — `Class.googleEventId`; bez niego nie da się wskazać wydarzenia do zmiany ani usunięcia
- [x] `ClassCalendarService` (`modules/google/`, `@Global`) — jedno miejsce utrzymujące kalendarz w zgodzie z zajęciami. Ten sam wzorzec co `AccessControlService`: logika w jednym serwisie, żeby kolejne miejsce tworzące zajęcia nie musiało jej odkrywać od nowa
- [x] `GoogleCalendarService` rozszerzony o `updateEvent` i `deleteEvent`; `createEvent` zwraca teraz **link ORAZ id**
- [x] **Osiem ścieżek pokrytych:** `create`, `createBulk` (*usunięty w 5.10*), **`groups.generateClasses`**, `update`, `updateBatch`, `updateStatus(CANCELLED)`, `remove`, `removeBatch`
- [x] `detach` woła się **przed** usunięciem zajęć — potem nie ma skąd wziąć `googleEventId`
- [x] Zasada bez zmian: Google **nigdy nie blokuje** operacji w Academy; nieudana synchronizacja trafia do logów
- [x] 24 testy jednostkowe (13 klienta + 11 warstwy domenowej)

**Zweryfikowane na żywo, na prawdziwym kalendarzu** (mamy działające credentials):
- generowanie z harmonogramu → 4 zajęcia, każde z własnym linkiem i `googleEventId`
- zmiana terminu → wydarzenie przesunięte w Google (`2026-11-06T21:00+01:00`)
- odwołanie → `status = cancelled` w Google, powiązanie wyczyszczone w bazie
- usunięcie → wydarzenie usunięte

Synchronizacja jest **jednokierunkowa** (Academy → Kalendarz). Dwukierunkowa wymagałaby webhooków Google i rozstrzygania konfliktów — nieproporcjonalne przy jednoosobowej szkole.

**Hotfix 5.8.1** — zgłoszone przez właściciela: zajęcia utworzone przez formularz nie miały linku. Przyczyna: `create` ma **dwa wyjścia** (gałąź grupowa i 1:1), a zmiana z 5.8 objęła tylko drugie. Zajęcia 1:1 i generowane z harmonogramu działały, grupowe nie — czyli najczęstszy przypadek. Przy okazji:
- `update` woła teraz `attach`, więc zajęcia sprzed włączenia integracji dostają link przy edycji (`attach` sam pomija te, które link już mają)
- `create` i `update` zwracają dane odczytane **po** dopięciu spotkania, żeby front dostał link od razu w odpowiedzi
- testy regresyjne na **obie** gałęzie `create` oraz na uzupełnianie przy edycji

### 5.9 — Widok „Dzisiaj" na dashboardach ✅

Zamiast osobnej zakładki — wzmocnienie dashboardów, bo tam użytkownik ląduje po zalogowaniu. Nauczyciel miał już sekcję „Dzisiaj", uczeń i rodzic nie.

- [x] `TodaySchedule` — **jeden komponent dla trzech portali**: godzina, tytuł, opis, grupa lub uczeń, **materiały przypięte do lekcji** i przycisk „Dołącz"
- [x] Zajęcia **trwające zostają na liście** — znikałyby dokładnie wtedy, gdy link jest najbardziej potrzebny
- [x] `GET /materials/by-classes?classIds=…` — **jedno zapytanie** dla wszystkich dzisiejszych lekcji zamiast osobnego na pozycję. Backend przecina listę z zajęciami dostępnymi dla użytkownika, więc podanie cudzego `classId` nic nie da (zweryfikowane realnym żądaniem)
- [x] Trasa `by-classes` **przed** `:id` w kontrolerze — inaczej `:id` przechwyciłby ją jako identyfikator materiału
- [x] 14 testów komponentu + weryfikacja endpointu na żywo

**Naprawione przy okazji — dwa braki wykryte podczas podpinania:**
- Uczeń i rodzic pytali o zajęcia **osobno dla każdej grupy** (`useQueries` per `groupId`), przez co **lekcje 1:1 w ogóle nie trafiały na dashboard**. Zastąpione jednym `useClasses` — backend od 5.2 sam zawęża wyniki do zalogowanego użytkownika
- Rodzic **nie miał przycisku „Dołącz" w ogóle**, mimo że przy niepełnoletnich to zwykle on sadza dziecko do komputera
- Uczeń pytał tylko o `SCHEDULED`, więc trwające zajęcia znikały mu z widoku

### 5.10 — Usunięcie martwego kodu ✅

Dwie pozycje odnotowane przy porządkowaniu dokumentacji, obie rozstrzygnięte decyzją właściciela.

- [x] **`Material.isPublic` usunięte z modelu** (migracja `remove_material_is_public`). Pole istniało od Fazy 1, ale **nic w UI nie pozwalało go ustawić**, więc żaden materiał nigdy nie był publiczny. Kontrola dostępu opiera się teraz wyłącznie na powiązaniu z grupą/zajęciami i na tym, kto materiał wgrał
- [x] **`RecurringClassModal` (389 linii) + `POST /classes/bulk` usunięte.** Komponent nie był podpięty do żadnej strony od Fazy 2.4, gdy zastąpił go workflow `GroupSchedule → Generuj zajęcia`

**Dlaczego to nie był tylko porządek:** martwy kod aktywnie wprowadzał w błąd. Przy integracji Meet (5.7) pokryłem ścieżkę `bulk` — martwą — a **pominąłem generowanie z harmonogramu**, czyli tę faktycznie używaną. Usunięcie zmniejsza liczbę miejsc tworzących zajęcia z czterech do trzech.

### 5.11 — Audyt: limity żądań, koszty nadużyć, kontrola dostępu ✅

Pełny raport: `docs/technical/SECURITY-AUDIT-2026-08-11.md` (16 ustaleń).

Audyt pytał nie „czy da się to zrobić", tylko **„co się stanie, jeśli ktoś zrobi to
10 000 razy na minutę"** — bo rejestracja jest otwarta, więc konto STUDENT dzieli od
anonima jeden formularz. Punkt wyjścia: 5.5 zamknęła rate limiting na auth, ale
**tylko na auth**.

**Limity żądań (P0–P1):**
- [x] `ThrottlerGuard` **globalnie** — limit miał 5 tras ze 172, więc streaming plików,
      raporty XLSX i tworzenie sesji Stripe przyjmowały nieograniczoną liczbę żądań
- [x] Dwie warstwy: sufit per IP na cały serwis + warstwa robocza per **tożsamość** i
      trasa. Kubełkowanie po skrócie tokenu, nie po IP — szkoła siedzi za jednym NAT-em,
      więc limit per IP dawałby jednemu uczniowi możliwość odcięcia całej klasy
- [x] **Naprawiony cichy błąd konfiguracji z 5.5:** `@Throttle({ auth: {} })` nadpisywał
      tylko warstwę `auth`, a `mail` (3/min) obowiązywała wszystkie trasy — logowanie było
      realnie ścinane do 3/min zamiast deklarowanych 10. Niewidoczne w dev, bo compose
      podnosi oba limity do 1000. Dlatego zaostrzenia nadpisują teraz **jedną** warstwę
- [x] Osobne limity: upload, download (egress!), raport, checkout Stripe
- [x] `TRUST_PROXY_HOPS` — liczba warstw proxy, nigdy `true` (`true` pozwala klientowi
      podmienić `X-Forwarded-For` i obejść limity jednym nagłówkiem)
- [x] Limit wysyłki **per adres odbiorcy** obok limitu per IP — ten drugi nie hamuje
      zalewania jednej skrzynki z puli adresów

**Wyczerpanie zasobów (P0–P1):**
- [x] **Multer dostał `limits.fileSize`** — `MaxFileSizeValidator` sprawdzał rozmiar
      *po* zbuforowaniu całego ciała w RAM, więc deklarowane 50 MB nie chroniło przed
      żądaniem 5 GB. Najgroźniejsze pojedyncze ustalenie audytu
- [x] Allowlista MIME + rozszerzenie klucza w MinIO z allowlisty, nie z `originalname`
      (`raport.pdf.html`, `../../etc/passwd`). `Content-Type` przy pobieraniu też przez
      allowlistę. `image/svg+xml` celowo poza nią
- [x] `@Max` na `ClassQueryDto.limit` — brakowało, więc `?limit=1000000` szło prosto do
      `take`. Sufit **200**, nie 100 jak w pozostałych listach: kalendarz pobiera miesiąc
      naraz i przy setce gubił połowę siatki (wyszło dopiero w E2E)
- [x] Twardy limit wierszy raportów XLSX zamiast OOM; jawne limity body parsera
- [x] Cron kasujący wygasłe refresh tokeny — tabela rosła w nieskończoność

**Kontrola dostępu (P2)** — ten sam wzorzec, który wypleniały 5.2–5.3, pominięty w sześciu miejscach:
- [x] Pięć tras materiałów sprawdzało tylko rolę: nauczyciel mógł **skasować cudzy
      materiał** i **przypiąć dowolny materiał do dowolnej grupy w szkole**, czyli
      opublikować go uczniom, których nie uczy. Nowa metoda `assertCanModifyMaterial`
- [x] `GET /attendance/student/:id` **nie sprawdzał roli TEACHER w ogóle** — dowolny
      nauczyciel czytał frekwencję dowolnego ucznia. Nowa metoda `assertCanReadStudent`

**Hardening auth (P3):**
- [x] Wyrównanie czasu logowania haszem-atrapą — brak konta odpowiadał natychmiast,
      istniejące po ~50–100 ms argon2; różnica zdradzała, które adresy są prawdziwe
- [x] Blokada konta po serii nieudanych prób (10, blokada rosnąca 1/5/15/60 min) —
      limit per IP nie hamuje zgadywania rozłożonego po wielu adresach
- [x] **Refresh tokeny i tokeny resetu haszowane** (SHA-256). Wyciek bazy przestaje
      oddawać gotowe sesje na 7 dni i możliwość zmiany cudzego hasła.
      ⚠ Migracja `add_login_lockout_and_token_hashing` **kasuje istniejące tokeny** —
      przy wdrożeniu wszyscy muszą zalogować się ponownie

**Konfiguracja (P4):**
- [x] `getOrThrow` dla sekretów MinIO i Resend — `config.get('MINIO_ACCESS_KEY',
      'minioadmin')` to ten sam fail-open co `?? ''` z reguły nr 4 w `CLAUDE.md`:
      wdrożenie bez zmiennych **wstawało** i po cichu łączyło się znanym hasłem

- [x] +34 testy jednostkowe, +6 E2E; zweryfikowane realnymi żądaniami (403/200, brak
      surowych tokenów w bazie, blokada konta, odrzucenie `text/html` i `image/svg+xml`)

**Co audyt sprawdził i nie zgłosił:** frontend nie trzyma tokenu w `localStorage`
(`partialize` zapisuje tylko `user`), zero `dangerouslySetInnerHTML`, webhook Stripe
weryfikuje podpis poprawnie, brak surowego SQL (zero wektora SQLi), logi używają `id`
zamiast e-maila.

### 5.12 — Pentest API i bazy (2026-12-23) ✅

Ataki wykonane na działającym API z produkcyjnymi limitami, powtórzone po naprawie.
SQL injection: brak (40 żądań, zero surowego SQL). Znalezione i zamknięte:

- [x] **Obejście limitów** — losowy `Authorization: Bearer x` dawał świeży limit logowania
      i maili. Trasy publiczne liczą teraz po IP
- [x] **Cudze pliki** — `POST /materials` przyjmował `fileKey`, więc nauczyciel czytał
      i kasował pliki innych. Pole usunięte z DTO
- [x] **Stored XSS** — `url` materiału przyjmował `javascript:`. Tylko `http(s)`, a front
      dodatkowo nie otwiera innych adresów
- [x] **Frekwencja obcego ucznia** — `studentId` z body nie był sprawdzany (wyciek
      e-maila + powiadomienie). Nowa metoda `assertStudentsInClass`
- [x] **HTML w mailach** — imię z formularza rejestracji trafiało do szablonu bez escapowania
- [x] **Blokada konta** — licznik atomowy, reset hasła zdejmuje blokadę, odpowiedź na
      zablokowane konto trwa tyle samo co na nieistniejące
- [x] **Token weryfikacji e-maila** — SHA-256 w bazie, wycięty z logów
- [x] Walidacja zamiast 500: `resend-verification`, `verify-email`, `GET /payments?from=`
- [x] **Baza** — API na koncie bez superusera, porty Postgresa i MinIO tylko na `127.0.0.1`,
      Redis usunięty
- [x] **Zależności** — zero krytycznych. `react-router` załatany w v7 (7.18.8). Zostaje m.in.
      `minio` (brak poprawki; `npm audit` proponuje cofnięcie do 7.1.3, które nic nie
      zmienia). Podatne dekodowanie URL-i i strumienie JSON nie są u nas wywoływane
- [x] **CI** — macierz ról na wszystkich trasach (`test/access-matrix.e2e-spec.ts`),
      `npm audit`, Semgrep

**Świadomie zostaje:** rejestracja zwraca `EMAIL_TAKEN`, czyli zdradza istnienie konta —
formularz tego komunikatu używa.

- [ ] Ponowny pentest na stagingu (HTTPS, proxy, OWASP ZAP) — czeka na staging z Fazy 6

### Pozostałe rozszerzenia (przyszłość)

- [ ] Zadania domowe (upload, ocenianie)
- [ ] Testy poziomujące (quiz builder)
- [ ] Tracking postępów ucznia
- [ ] Raporty: dodatkowe typy + eksport PDF
- [ ] Aplikacja mobilna (React Native lub PWA)
- [ ] Czat wewnętrzny (nauczyciel ↔ uczeń)

---

## ▶ Co robimy teraz?

**Fazy 1–5 zamknięte** (stan 2026-08-11). Wszystkie cztery role mają pełne UI (36 stron,
70 tras API), kontrola dostępu przeszła trzy audyty, limity żądań są globalne, a zajęcia
dostają automatyczne linki Google Meet z pełnym cyklem życia wydarzeń.

**Aplikacja jest funkcjonalnie gotowa. Do publikacji nie jest.** Różnica leży poza
kodem funkcji: brakuje obrazów produkcyjnych, stron prawnych i infrastruktury —
patrz **Faza 6** niżej. Pełna analiza hostingu: `docs/technical/DEPLOYMENT.md`.

**Zamknięte w Fazie 5:** portal nauczyciela (5.1, 5.6), kontrola dostępu i audyty bezpieczeństwa (5.2–5.5, 5.11), Google Meet z pełnym cyklem życia (5.7–5.8), widok „Dzisiaj" na dashboardach (5.9), usunięcie martwego kodu (5.10).

**Rekomendowana kolejność:**

1. **Faza 6.1 + 6.2** — blokery prawne i techniczne. Bez nich nie da się opublikować,
   a 6.1 blokuje dodatkowo włączenie trybu live w Stripe
2. **Faza 6.3** — backupy. Jedyna pozycja, której zaniedbanie kończy działalność
3. **Faza 6.5** — braki widoczne dla pierwszego użytkownika (zmiana hasła, 404, rodzeństwo)
4. Reszta Fazy 6 równolegle

**Odłożone do czasu publikacji — produkt:** zadania domowe (upload + ocenianie),
tracking postępów ucznia, czat wewnętrzny. Wszystkie trzy są rozsądnym kierunkiem,
ale dokładanie funkcji do aplikacji, której nikt nie używa, nie przybliża jej do
użytkowników.

**Odłożone — jakość:**
- Testy jednostkowe paneli bez pokrycia: grupy, materiały, użytkownicy, dashboardy admina (dziś 86 testów w 8 plikach — `pages/auth`, `PaymentsPage`, `TeacherClassesPage`, `TeacherGroupDetailPage`, `TodaySchedule`, `ParentSetupPage`)

**Drobiazgi odnotowane po drodze:**
- Synchronizacja z Kalendarzem Google jest **jednokierunkowa**: ręczna zmiana w kalendarzu nie wróci do aplikacji i zostanie nadpisana przy najbliższej edycji zajęć

---

## Faza 6 — Publikacja

> Stan na 2026-08-11. **To jest lista rzeczy dzielących działającą aplikację od
> działającej usługi.** Nie ma tu nowych funkcji produktowych — wszystko poniżej to
> warunek tego, żeby ktokolwiek z zewnątrz mógł z tego korzystać legalnie i bezpiecznie.
>
> Analiza hostingu z uzasadnieniem wyborów: `docs/technical/DEPLOYMENT.md`.

**Kolejność ma znaczenie.** 6.1 to blokery prawne — bez nich publikacja jest
niedopuszczalna, a Stripe i tak nie włączy trybu live. 6.2 to blokery techniczne —
bez nich nie ma czego wdrożyć. Reszta może iść równolegle.

### 6.1 — Blokery prawne 🔴

Aplikacja przetwarza dane osobowe **małoletnich** i przyjmuje płatności. To nie jest
obszar, w którym „później się doda" jest opcją.

Szkice obu dokumentów są w aplikacji od 2026-12-26, oznaczone jako projekt. Decyzje szkoły i pytania do prawnika: `docs/LEGAL.md`.

- [ ] **Polityka prywatności** (RODO) — administrator danych, podstawa prawna, zakres,
      okres retencji, prawa osoby, odbiorcy (Stripe, Resend, Google, hosting)
- [ ] **Regulamin świadczenia usług** — ustawa o świadczeniu usług drogą elektroniczną
      + prawa konsumenta (odstąpienie, reklamacje, zasady płatności i odwoływania zajęć)
- [x] **Strony `/polityka-prywatnosci` i `/regulamin`** z linkami w stopce. Stripe wymaga obu pod publicznym adresem przed
      włączeniem trybu live
- [x] **Zgoda rodzica na konto dziecka** — obowiązkowa przy zakładaniu, z datą. Gdy konto założyła szkoła, o zgodę
      prosi panel rodzica, a admin widzi „Brak zgody”. Treść do akceptacji prawnika (`docs/LEGAL.md`)
- [ ] **Umowy powierzenia przetwarzania (DPA)** — Stripe, Resend, Google, dostawca
      hostingu. Wszystkie udostępniają je standardowo; trzeba je zaakceptować i zarchiwizować
- [ ] **Rejestr czynności przetwarzania** (RODO art. 30)
- [ ] **Akceptacja regulaminu przy rejestracji** z zapisem daty
- [x] **Prawo do usunięcia danych** — admin usuwa osobę z listy; płatności, obecność i zajęcia zostają bez nazwiska.
      Najpierw trzeba ją wypisać z grup i rozliczyć (aplikacja mówi, co jeszcze zrobić)
- [x] **Eksport własnych danych** (art. 15 i 20) — „Pobierz moje dane” w menu każdej roli, plik Excel; rodzic dostaje też dane dzieci
- [ ] **Dane identyfikacyjne firmy w stopce** — nazwa, adres, NIP, kontakt (obowiązek
      informacyjny). Zmyślone dane kontaktowe usunięte 2026-12-23, prawdziwych brakuje
- [x] **Usunąć nieprawdziwe dane z landing page** — „500+ uczniów", „4 lata",
      „97% poleca" oraz trzy zmyślone opinie z awatarami. Dla szkoły, która nie
      zaczęła działać, to wprowadzanie w błąd (UOKiK), a nie copywriting
- [ ] **Cookie/consent** — dziś aplikacja używa wyłącznie `localStorage` na motyw i
      dane usera oraz cookie `httpOnly` na sesję, czyli technicznie niezbędnych (bez
      banera). Jeśli dojdzie analityka — baner staje się obowiązkowy

### 6.2 — Blokery techniczne 🔴

Kod gotowy 2026-12-23, zostały kroki na serwerze. Instrukcja: `docs/technical/DEPLOYMENT.md`.

- [x] **Obrazy produkcyjne** — `apps/api/Dockerfile` (bez zależności dev, użytkownik `node`)
      i `apps/web/Dockerfile` (statyczne pliki w Caddy). Migracje uruchamia osobny
      kontener `migrate` na koncie właściciela bazy, więc API zostaje na koncie bez praw
      do schematu
- [x] **`.dockerignore`**
- [x] **`docker-compose.prod.yml`** — porty na hoście ma tylko Caddy; API nie dostaje
      hasła właściciela bazy; brak zmiennej zatrzymuje start
- [x] **Caddy z TLS** — `docker/caddy/Caddyfile`, certyfikat Let's Encrypt automatycznie
- [x] **Health check** — `GET /api/v1/health`, 503 gdy baza nie odpowiada
- [x] **Pierwszy admin** — `create-admin` (`apps/api/src/cli/`), losowe hasło pokazane raz
- [x] **Usunąć Redis** — zrobione w 5.12
- [x] **`TRUST_PROXY_HOPS`** — ustawione na 1 w compose; podrobiony `X-Forwarded-For` nie
      obchodzi limitu logowania (sprawdzone na żywo)
- [x] **CI stawia stack produkcyjny** na każdym PR-ze (job `docker`)
- [ ] **Sekrety produkcyjne** — wygenerować na serwerze wg `.env.prod.example`.
      `JWT_REFRESH_SECRET` nie jest potrzebny, kod go nie używa
- [ ] **Domena + DNS** — rekord A na VPS, `DOMAIN` w `.env`

### 6.3 — Backup i odtwarzanie 🔴

> Backup, którego nie odtworzono, nie jest backupem. To największe ryzyko operacyjne
> całego wdrożenia — większe niż jakakolwiek podatność z audytów.

Skrypt i próba odtworzenia gotowe 2026-12-23, instrukcja: `docs/technical/BACKUP.md`. Zostały kroki,
które wymagają serwera i konta na dysk zewnętrzny.

- [x] `scripts/backup.sh`: `pg_dump` + pliki w jednej kopii `restic`, szyfrowanie, retencja: wszystkie z 3 dni, 7 dziennych, 4 tygodniowe
- [ ] Na serwerze: konto B2, wpis w cronie **systemowym**, powiadomienie o nieudanej kopii
- [x] **Backup bucketu z plikami** — sama baza nie wystarcza; materiały to osobny zasób
- [x] **Przećwiczone odtworzenie na czystej bazie** — `scripts/test-backup.sh`, biegnie też w CI
- [ ] Comiesięczny test na prawdziwej kopii wpisany w kalendarz
- [x] Procedura odtworzenia spisana krok po kroku (do wykonania pod presją, nie z pamięci)

### 6.4 — Usługi zewnętrzne w trybie produkcyjnym 🟡

- [ ] **Stripe live** — weryfikacja konta firmowego (KYC), numer konta, klucze live.
      Wymaga ukończonego 6.1 (regulamin + polityka pod publicznym adresem)
- [ ] **Webhook Stripe na produkcji** — endpoint zarejestrowany w dashboardzie i
      `STRIPE_WEBHOOK_SECRET` stamtąd. Dzisiejszy `stripe listen --skip-verify`
      w compose to tryb dev i **nie może** trafić na produkcję
- [ ] **Faktury / paragony** — polski przedsiębiorca ma obowiązek udokumentować
      sprzedaż. Do rozstrzygnięcia: Stripe Invoicing, integracja z systemem księgowym,
      czy wystawianie ręczne. **Dziś aplikacja nie generuje żadnego dokumentu sprzedaży**
- [ ] **Resend** — własna domena zweryfikowana + **SPF, DKIM, DMARC** w DNS. Bez tego
      maile o resecie hasła i danych logowania dziecka trafią do spamu, czyli
      użytkownik nie wejdzie do aplikacji
- [ ] **Google Calendar** — credentials produkcyjne, ekran zgody OAuth zweryfikowany
      przez Google (dziś działa na testowych)
- [x] **Pliki zostają w MinIO na serwerze** (decyzja 2026-12-27) — przed awarią serwera chroni
      kopia plików w B2. Przeniesienie na S3 wróci, gdy zabraknie miejsca na dysku

### 6.5 — Braki aplikacji blokujące realne użycie 🟡

Wyszły przy audycie 2026-08-11 — funkcje, których brak zauważy pierwszy prawdziwy użytkownik.

- [ ] **Zmiana hasła przez zalogowanego użytkownika** — **nie istnieje**. Jedyna droga
      to „zapomniałem hasła" i mail. Dla dziecka z loginem `@academy.pl` (nie skrzynka)
      oznacza to, że hasło zmienia wyłącznie rodzic przez reset
- [ ] **Edycja własnego profilu** (imię, nazwisko, telefon) — brak; wszystko przez admina
- [ ] **Strona 404** — dziś `path="*"` przerzuca na `/login`, więc zalogowany użytkownik
      po literówce w URL-u zostaje wyrzucony z aplikacji
- [ ] **ErrorBoundary** — brak; wyjątek w renderze daje białą stronę bez komunikatu
- [ ] **Rodzeństwo** — `setup-child` dopuszcza **jedno dziecko na rodzica**
      (`CHILD_ALREADY_SET`). Rodzic dwójki dzieci nie założy drugiego konta
- [ ] `AnimatePresence` bez `mode="wait"` w `AdminLayout`, `StudentLayout`,
      `ParentLayout` — przez moment renderują się dwie kopie strony. Naprawione tylko
      w `TeacherLayout` (5.1), reszta odnotowana i nietknięta

### 6.6 — Obserwowalność 🟡

Instrukcja: `docs/technical/MONITORING.md`.

- [x] **Error tracking** — Sentry (UE) dla API, zadań w tle i przeglądarki, bez danych osobowych;
      zamiast białej strony użytkownik widzi komunikat. Klucze do wpisania na serwerze
- [ ] **Monitoring dostępności** — zewnętrzny ping na `/health` z alertem (wymaga domeny)
- [ ] **Alert o niepowodzeniu backupu** — cichy backup, który przestał działać, jest
      gorszy niż jego brak, bo daje fałszywe poczucie bezpieczeństwa
- [x] **Rotacja i retencja logów** — najwyżej 50 MB na kontener
- [ ] Rozważyć structured logging (pino) zamiast domyślnego loggera Nesta

### 6.7 — Proces wdrożeniowy 🟢

- [x] **Wdrożenie jedną komendą** — `scripts/deploy.sh`: kopia, migracje, podmiana. Zła migracja nie zatrzymuje
      działającej wersji. Ćwiczone w CI (`scripts/test-deploy.sh`)
- [x] **Przycisk Deploy na GitHubie** — `.github/workflows/deploy.yml`, uruchamiany tylko ręcznie
- [ ] Na serwerze: klucz i sekrety dla przycisku, pierwsza próba (`DEPLOYMENT.md`, punkt 3)
- [x] **Staging dla testera** — `scripts/staging.sh up` (lokalnie, przez tunel)
- [ ] **Stałe środowisko staging** — albo świadoma decyzja, że wdrażamy prosto na produkcję
      (przy jednoosobowej szkole to obronne, ale ma być decyzją, nie przeoczeniem)
- [x] **Procedura powrotu** — `DEPLOYMENT.md`, punkt 4, także z migracją bazy
- [ ] **Smoke test po wdrożeniu** — logowanie każdą rolą, utworzenie zajęć, płatność
      testowa, wysyłka maila

- [x] **NestJS 12 i TypeScript 6** — paczki `@nestjs/*` 12 są tylko w ESM, więc Jest działa z `--experimental-vm-modules`
      (ustawione w skryptach; gołe `npx jest` nie wczyta Nesta)

- [x] **Prisma 7** — połączenie przez sterownik `pg`, adres bazy w `prisma.config.ts`.
      Na 8 świadomie nie przechodzimy: ma inny klient i inny system migracji, trzeba by przepisać każde zapytanie

### 6.8 — Do rozstrzygnięcia przed startem 🟢

Pytania, na które trzeba odpowiedzieć świadomie — nie mają jednej poprawnej odpowiedzi:

- [x] **Postgres w kontenerze czy managed?** W kontenerze, na jednym VPS w UE (decyzja 2026-12-27).
      Ceny i powody w `DEPLOYMENT.md`
- [ ] **Kto odpowiada za dane, gdy właściciel jest na urlopie?** Jednoosobowa
      administracja to pojedynczy punkt awarii również organizacyjny
- [ ] **Co się dzieje z danymi ucznia po zakończeniu nauki?** Retencja musi być
      zapisana w polityce prywatności, a najlepiej wymuszona w kodzie
- [ ] **Skalowanie** — cztery `@Cron` działają wewnątrz procesu API, więc **API musi
      działać w dokładnie jednej instancji**. Druga = podwójne maile i powiadomienia.
      Wyjście: wydzielić crony do workera albo blokada rozproszona (wtedy Redis, dziś
      nieużywany, nabrałby sensu)

---

### Zrobione wcześniej (nie wymaga powtórki)

- [x] Rate limiting — globalny, warstwowy, z osobnymi limitami dla operacji drogich (5.11)
- [x] Odporność na wyczerpanie RAM przy uploadzie i zrzut tabel przez `limit` (5.11)
- [x] Kontrola dostępu na wszystkich endpointach nie-admin, z regresją w E2E (5.2, 5.3, 5.11)
- [x] Tokeny sesji i resetu haszowane w bazie (5.11)
- [x] Sekrety przez `getOrThrow` — aplikacja nie wstanie z pustym kluczem (5.4, 5.11)
- [x] Brak domyślnych haseł w `docker-compose.yml` (5.5)
- [x] Nagłówki bezpieczeństwa (helmet), e-maile poza logami (5.5)
- [x] Ochrona `main` + secret scanning + Dependabot (Faza 0)
---

## Faza 7 — Redesign

Kierunek „Plan lekcji”: plan dnia na osi czasu, sprawy do załatwienia pod nim, szczegóły
zajęć w panelu bocznym. Zasady: kolory tylko z tokenów w `apps/web/src/index.css`, akcent
wyłącznie dla akcji głównej i zaznaczenia, kolor zajęć = język, bez gradientów i animacji wejścia.

- [x] **7.1 Fundament i ekran „Dziś”** — tokeny (jasny domyślny, ciemny do wyboru), Instrument Sans,
  wspólna powłoka `AppShell` z menu na telefonie, `/admin` jako pulpit dnia, `ClassPanel` z obecnością.
  Przy okazji naprawione: samo otwarcie listy obecności zapisywało całą grupę jako nieobecną,
  a zajęć 1:1 nie dało się zaznaczyć.
- [x] **7.2 Pozostałe ekrany admina** — menu z 9 pozycji do 7. Frekwencja jest zakładką Kalendarza
  („Do uzupełnienia”) i profilu ucznia, rodzice zakładką Uczniów, a eksport XLSX przyciskiem na stronie,
  której dotyczy (osobna strona Raportów zniknęła). Kwoty płatności są w zakładkach statusów, wyszukiwanie płatności działa po
  stronie API (wcześniej tylko na widocznej stronie).
- [x] **7.3 Panele nauczyciela, ucznia i rodzica** — rodzic ma jedną stronę na dziecko z zakładkami, uczeń
  i rodzic wspólne widoki (`components/learner`), nauczyciel panel zajęć bez opcji zarządzania.
  Przy okazji naprawione: nauczyciel widział zły dzień stałych terminów, uczniowi i rodzicowi ginęły
  zajęcia 1:1, a rodzic dostawał 403 przy pobieraniu pliku. Stare adresy przekierowują.
- [x] **7.4 Logowanie i strona główna** — jedna oprawa logowania, rejestracji i odzyskiwania hasła
  (`components/public`), strona główna napisana od nowa tylko z rzeczy, które aplikacja robi. Zniknęły zmyśleni
  lektorzy, liczby, kontakt i martwe linki do regulaminu. Do uzupełnienia przez szkołę: oferta, ceny, kontakt.
- [x] **7.5 „Czekają na ustalenie grupy”** — na ekranie „Dziś” nowi uczniowie z kontaktem do nich lub rodzica
  oraz rodzice, którzy nie dodali jeszcze dziecka. Grupę wybiera
  właściciel po rozmowie; po zapisaniu do grupy albo dodaniu zajęć 1:1 uczeń znika z listy.
- [x] **7.6 Usuwanie w profilu** — przycisk „Usuń” w profilu ucznia, rodzica i nauczyciela; rodzic dostał własny profil
  (kontakt, dzieci, zgody, odłączanie).
- [x] **7.7 Niepotwierdzony adres e-mail** — widać go na listach i w profilu, a administrator może wysłać link jeszcze raz.
  Konto założone przez administratora dostaje link od razu.
- [x] **7.8 Kolejne dziecko tego samego rodzica** — gdy e-mail rodzica ma już konto, formularz pyta o przypisanie do niego
  dziecka. Dziecko i rodzic powstają w jednym zapisie, więc błąd nie zostawia dziecka bez rodzica.
  Formularz znów pozwala dodać dziecko, a edycja dziecka nie zmienia już konta na pełnoletnie.
  Rodzica wybiera się z wyszukiwarki, która obejmuje wszystkich, a nie pierwszych stu. Tak samo ucznia w nowej płatności
  i w zajęciach 1:1.
- [x] **7.9 Pełna grupa** — przy zapisie ze strony grupy, tak jak z profilu ucznia, aplikacja pyta, czy zapisać mimo braku
  miejsc, i pokazuje wynik. Limit nie blokuje: o wyjątkach decyduje administrator.
- [x] **7.10 Język i poziom z listy** — na razie angielski, poziomy A1–C2. Enumy `Language` i `Level` w bazie
  i w `packages/shared`; nowy język to migracja i nazwa w `LANGUAGE_LABEL`.
  Strona główna mówi o angielskim, a przykładowy tydzień pokazuje różne grupy: dzieci, młodzież, dorośli i 1:1.


## Faza 8 — Naliczanie płatności z zajęć

- [x] **8.1 Pozycje płatności** — jedna pozycja na ucznia i zajęcia (`PaymentItem`), jedna funkcja licząca
  (`modules/billing/billing.plan.ts`) zamiast trzech niezależnych miejsc. Opis zasad: `docs/ARCHITECTURE.md`.
  Naprawione: zapis w trakcie miesiąca, zajęcia utworzone po 1. dniu, odwołanie i wypisanie po naliczeniu.
  Stare płatności nietknięte; nowe zasady obejmują zajęcia od miesiąca po wdrożeniu migracji.

- [x] **8.2 Wspólne wartości** — statusy, role i typy jako stałe zamiast tekstu w całym kodzie; polskie nazwy
  i limit pliku w `packages/shared` dla weba i eksportu do Excela. Test pilnuje zgodności z bazą.
- [x] **8.3 Notka dla administratora** — „Jak działa naliczanie?” w Płatnościach i w profilu ucznia (`BillingHelp.tsx`).

---

## Stan testów (2026-12-23)

| Zestaw | Liczba | Komenda | We flow | W CI |
|---|---|---|---|---|
| API — jednostkowe (23 suite'y) | 300 | `cd apps/api && npm test` | ✅ | ✅ |
| API — integracyjne (7 spec) | 71 | `cd apps/api && npm run test:e2e` | ❌ (Docker) | ✅ |
| Web — jednostkowe (14 plików, Vitest) | 93 | `cd apps/web && npm test` | ✅ | ✅ |
| E2E — Playwright (9 spec) | 68 | `npx playwright test` | ❌ (Docker) | ✅ |

**Razem 532 testów, wszystkie w CI.** Testy integracyjne (`test/*.e2e-spec.ts`) mają osobny config i nie wchodzą w skład `npm test` — wymagają `docker compose -f docker-compose.test.yml up -d` (postgres na 5433, tmpfs) i migracji. Poza flow lokalnym trzymają je wyłącznie wymagania Dockera; w CI biegną przy każdym pushu.
