# Production image: builds both workspaces, then runs the API, which also serves the web app.

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
RUN npm ci
COPY apps ./apps
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
# Runtime dependencies of the backend only.
RUN npm ci --omit=dev --workspace apps/backend --include-workspace-root=false && npm cache clean --force
COPY --from=build /app/apps/backend/dist apps/backend/dist
COPY apps/backend/database apps/backend/database
COPY --from=build /app/apps/frontend/dist apps/frontend/dist

WORKDIR /app/apps/backend
ENV PORT=3001 FRONTEND_DIST=/app/apps/frontend/dist
EXPOSE 3001
USER node
# Apply any new migrations, then start the server.
CMD ["sh", "-c", "node dist/scripts/migrate.js && exec node dist/index.js"]
