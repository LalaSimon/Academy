-- Tokeny weryfikacji e-maila leżą odtąd jako SHA-256, tak jak tokeny resetu i sesji.
-- Haszujemy w miejscu, więc linki wysłane przed wdrożeniem nadal działają.
UPDATE "User"
SET "emailVerificationToken" = encode(sha256(convert_to("emailVerificationToken", 'UTF8')), 'hex')
WHERE "emailVerificationToken" IS NOT NULL;
