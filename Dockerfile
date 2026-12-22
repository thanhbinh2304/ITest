# ================================
# Stage 1: Build NestJS & Prisma
# ================================
FROM node:20-alpine AS builder

WORKDIR /app

# OpenSSL cần thiết cho Prisma trên Alpine
RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
RUN HUSKY=0 npm ci --no-audit --no-fund

COPY . .

# Generate Prisma Client (chỉ cần dummy URL khi generate vì prisma.config.ts đọc DIRECT_URL)
RUN DIRECT_URL="postgresql://dummy:dummy@localhost:5432/dummy" \
    DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy" \
    npx prisma generate

# Build NestJS
RUN npm run build

# Tsc không copy file nhị phân (.node) của Prisma từ src sang dist
RUN mkdir -p dist/generated/prisma && cp -f src/generated/prisma/*.node dist/generated/prisma/ 2>/dev/null || true

# Xóa source maps & .d.ts không cần ở runtime + prune devDependencies để thu nhỏ image cho VPS 10GB disk
RUN find dist -type f \( -name "*.map" -o -name "*.d.ts" \) -delete \
    && npm prune --omit=dev \
    && npm cache clean --force

# ================================
# Stage 2: Production Runner
# ================================
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
# Cần thiết để Node resolve TypeScript path aliases ("*": ["./src/*"]) trong dist/
ENV NODE_PATH=/app/dist

RUN apk add --no-cache openssl

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/package-lock.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/prisma ./prisma

# Tạo thư mục logs cho Winston DailyRotateFile
RUN mkdir -p /app/logs && chown -R node:node /app/logs

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/v1').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main"]
