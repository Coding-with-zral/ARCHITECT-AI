FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS production
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/worker ./worker
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY wrangler.toml ./
EXPOSE 8787
CMD ["./node_modules/.bin/wrangler", "dev", "--local", "--host", "0.0.0.0", "--port", "8787"]
