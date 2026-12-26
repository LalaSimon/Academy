/**
 * Zakłada konto admina — jedyna droga na świeżej bazie, bo rejestracja publiczna
 * tworzy tylko STUDENT i PARENT. Istniejącego konta nie zmienia.
 *
 * docker compose -f docker-compose.prod.yml exec api \
 *   node dist/cli/create-admin EMAIL IMIĘ NAZWISKO
 */
import { randomBytes } from 'crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { isEmail } from 'class-validator';

async function main() {
  const [email, firstName, lastName] = process.argv.slice(2);
  if (!isEmail(email) || !firstName || !lastName) {
    throw new Error('Użycie: create-admin EMAIL IMIĘ NAZWISKO');
  }

  // Losowe hasło zamiast argumentu: argumenty zostają w historii powłoki.
  const password = randomBytes(18).toString('base64url');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    await prisma.user.create({
      data: {
        email,
        firstName,
        lastName,
        passwordHash: await argon2.hash(password),
        role: Role.ADMIN,
        emailVerified: true,
      },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new Error('Konto z tym adresem już istnieje — nic nie zmieniono.', {
        cause: err,
      });
    }
    throw err;
  } finally {
    await prisma.$disconnect();
  }
  console.log(`Admin utworzony. Hasło (pokazane tylko raz): ${password}`);
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
