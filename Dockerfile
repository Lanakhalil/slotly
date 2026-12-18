FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY angular.json tsconfig*.json ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 SLOTLY_DB_PATH=/app/data/slotly.sqlite
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /app/data && chown node:node /app/data
COPY --from=build /app/dist/slotly/browser ./dist/slotly/browser
COPY server ./server
USER node
EXPOSE 3000
VOLUME ["/app/data"]
CMD ["npm", "run", "serve"]
