# syntax=docker/dockerfile:1

# ---- 1. Dependências (com as de desenvolvimento, para compilar e migrar) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# ---- 2. Build: checa tipos e empacota com esbuild ----
# Esta imagem também roda as migrações e o seed (serviço "migrate" do compose),
# porque o CLI do Prisma é dependência de desenvolvimento.
FROM node:22-alpine AS build
WORKDIR /app
ENV CI=true
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 3. Runtime: só dependências de produção + o bundle ----
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist

# Não roda como root dentro do container.
USER node
EXPOSE 3333
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3333}/health || exit 1
CMD ["node", "--enable-source-maps", "dist/server.js"]
