# syntax=docker/dockerfile:1

FROM node:24-alpine AS deps
WORKDIR /app
# Install dependencies before copying the source, so a code change reuses this layer.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Development image: the Vite dev server with hot reload. Source is bind-mounted.
FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]

FROM deps AS build
COPY . .
RUN npm run build

# Production image: static files behind nginx, which also proxies /api to the backend.
FROM nginx:1.28-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
