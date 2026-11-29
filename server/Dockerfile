FROM node:26-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN npm install --no-audit --no-fund

COPY server ./server
RUN npm --workspace server run build

FROM node:26-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001 \
    DATABASE_PATH=/var/data/voiceyatra.sqlite

COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN npm install --no-audit --no-fund --omit=dev && npm cache clean --force

COPY --from=build /app/server/dist ./server/dist

RUN mkdir -p /var/data

EXPOSE 3001
CMD ["node", "server/dist/index.js"]
