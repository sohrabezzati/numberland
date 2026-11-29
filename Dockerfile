FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
COPY server ./server
COPY tgcloud/lib/catalog.js ./tgcloud/lib/catalog.js

RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_PATH=/app/data/yektap.db

VOLUME ["/app/data"]
EXPOSE 3000

CMD ["npm", "start"]

