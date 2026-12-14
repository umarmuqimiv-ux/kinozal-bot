FROM node:20-slim

# Install OpenSSL required by Prisma query/migration engines
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
COPY web/package.json web/package-lock.json* ./web/
RUN npm ci && npm --prefix web ci

COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src
COPY web ./web

RUN npm run build

ENV NODE_ENV=production

CMD ["npm", "start"]
