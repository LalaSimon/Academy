CREATE TYPE "Language" AS ENUM ('ENGLISH');
CREATE TYPE "Level" AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');

-- Text was typed by hand, so known spellings are recognised and anything else becomes empty
ALTER TABLE "Group"
  ALTER COLUMN "language" TYPE "Language" USING (
    CASE WHEN lower(trim("language")) IN ('angielski', 'english', 'en') THEN 'ENGLISH' END
  )::"Language",
  ALTER COLUMN "level" TYPE "Level" USING (
    CASE WHEN upper(trim("level")) IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2') THEN upper(trim("level")) END
  )::"Level";
