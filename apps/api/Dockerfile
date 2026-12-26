# Build z katalogu głównego repo: docker build -f apps/api/Dockerfile .
FROM node:24-alpine AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

# Ten etap uruchamia też migracje (docker-compose.prod.yml), bo ma Prisma CLI.
FROM manifests AS build
RUN npm ci --workspace=apps/api
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN npx prisma generate && npm run build

FROM manifests AS deps
RUN npm ci --workspace=apps/api --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app ./
# Uruchamiany wprost: Node sam usuwa typy.
COPY packages/shared ./packages/shared
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/apps/api/dist ./apps/api/dist
WORKDIR /app/apps/api
USER node
CMD ["node", "--enable-source-maps", "dist/main"]
