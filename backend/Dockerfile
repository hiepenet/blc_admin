# ----------------------------------------------------
# Stage 1: Build & Dependencies
# ----------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Install OpenSSL required by Prisma engine on Alpine
RUN apk add --no-cache openssl

# Copy dependency specifications
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies (including devDependencies for prisma generate)
RUN npm ci

# Generate Prisma Client
RUN npx prisma generate

# Copy the rest of backend source
COPY . .

# ----------------------------------------------------
# Stage 2: Production Runtime
# ----------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

# Install OpenSSL and dumb-init for proper PID 1 signal handling
RUN apk add --no-cache openssl dumb-init

ENV NODE_ENV=production
ENV PORT=5000

# Copy required assets from builder
COPY --chown=node:node package*.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/prisma ./prisma
COPY --chown=node:node --from=builder /app/src ./src
COPY --chown=node:node docker-entrypoint.sh ./docker-entrypoint.sh
RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh
RUN mkdir -p /app/uploads/issues && chown -R node:node /app/uploads

# Run with least-privilege user
USER node

EXPOSE 5000

ENTRYPOINT ["/usr/bin/dumb-init", "--", "./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
