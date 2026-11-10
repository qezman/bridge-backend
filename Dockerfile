# syntax=docker/dockerfile:1.7
# Build: docker buildx build --platform linux/amd64 --build-context web=../bridge-frontend -t bridge .

# Web app build only; static output, so it runs natively on the build machine
FROM --platform=$BUILDPLATFORM node:22-alpine AS web-build
WORKDIR /web
COPY --from=web package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --from=web . .
RUN npm run build

# Runtime: Node 22 runs the TypeScript sources directly (type stripping), so no compile step
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    NODE_EXTRA_CA_CERTS=/etc/ssl/certs/rds-global-bundle.pem
WORKDIR /app

# Amazon RDS CA bundle, so DATABASE_URL can use sslmode=verify-full
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
    /etc/ssl/certs/rds-global-bundle.pem

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY src ./src
COPY scripts ./scripts
COPY migrations ./migrations
COPY --from=web-build /web/dist ./public

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

CMD ["node", "src/server.ts"]
