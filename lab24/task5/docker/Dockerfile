FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY task5 ./task5
COPY lib ./lib
COPY config ./config

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 WS_PORT=3001
COPY --from=build /app ./
EXPOSE 3000 3001
CMD ["node", "task5/src/server.js"]
