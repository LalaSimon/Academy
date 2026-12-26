/**
 * Issues a verification token for the given email in the test DB and prints it.
 * The DB stores only its SHA-256 (the raw one goes out by mail), so it can't be read back.
 * Run from the apps/api directory so Prisma client is available.
 * Usage: node helpers/getVerificationToken.js <email>
 */
const { createHash, randomBytes } = require('crypto');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: node getVerificationToken.js <email>');
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { emailVerificationToken: true },
    });
    if (!user) {
      console.error('USER_NOT_FOUND');
      process.exit(1);
    }
    if (!user.emailVerificationToken) return;
    const token = randomBytes(32).toString('hex');
    await prisma.user.update({
      where: { email },
      data: { emailVerificationToken: createHash('sha256').update(token).digest('hex') },
    });
    process.stdout.write(token);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
