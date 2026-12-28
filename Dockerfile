FROM oven/bun:1.5.0-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts

FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# Makes PDFs quick to render, see tools/pdf-fit
FROM rust:1.99-alpine AS pdf-fit
WORKDIR /build
COPY tools/pdf-fit/Cargo.toml tools/pdf-fit/Cargo.lock ./
COPY tools/pdf-fit/src ./src
RUN cargo test --release --locked && cargo build --release --locked

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# PDFium renders the project PDFs, see scripts/convert-pdf.py
RUN apk add --no-cache python3 py3-pillow && \
    apk add --no-cache --virtual .pip py3-pip && \
    pip install --no-cache-dir --break-system-packages --no-deps pypdfium2==5.16.1 && \
    apk del .pip && \
    addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=pdf-fit /build/target/release/pdf-fit /usr/local/bin/pdf-fit
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY scripts ./scripts
# For scripts/admin-link.ts
COPY src/server/auth.ts src/server/json-store.ts src/server/paths.ts ./src/server/

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["bun", "server.js"]
