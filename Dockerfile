FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.ts vite.admin.config.ts tsconfig.json ./
COPY public ./public
COPY src ./src
COPY admin ./admin
COPY server ./server
COPY tgcloud/lib/catalog.js ./tgcloud/lib/catalog.js

# Storefront → dist/, admin console → dist-admin/
RUN npm run build:all

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
# Inside the container the admin listener must accept the mapped port; publish it on the host's
# loopback only (docker run -p 127.0.0.1:3001:3001) and expose it through the admin subdomain.
ENV ADMIN_PORT=3001
ENV ADMIN_HOST=0.0.0.0
ENV DATABASE_PATH=/app/data/yektap.db

VOLUME ["/app/data"]
EXPOSE 3000 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "Promise.all([fetch('http://127.0.0.1:3000/api/health'),fetch('http://127.0.0.1:3001/api/health')]).then(r=>process.exit(r.every(x=>x.ok)?0:1)).catch(()=>process.exit(1))"

# SIGTERM → graceful shutdown (drains sync/translation jobs, closes the DB).
STOPSIGNAL SIGTERM
CMD ["npx", "tsx", "server/index.ts"]
