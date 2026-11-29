FROM node:26-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

FROM node:26-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production \
    PORT=10000 \
    DATABASE_PATH=/var/data/voiceyatra.sqlite

COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/client/public/build-info.json ./client/public/build-info.json

EXPOSE 10000
CMD ["node", "server/dist/index.js"]
