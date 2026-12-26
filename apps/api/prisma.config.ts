import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

if (existsSync('.env')) process.loadEnvFile();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // Not env(): that one throws when unset, and `generate` needs no database.
  datasource: { url: process.env.DATABASE_URL },
});
