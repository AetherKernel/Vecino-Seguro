# syntax=docker/dockerfile:1
#
# Imagen del backend de Vecino Seguro (ADR-105). El contexto es la RAIZ del repo, porque
# el backend importa las reglas de negocio de ../src/lib:
#
#   docker build -f backend/Dockerfile -t vecino-seguro-api .
#
# Multi-etapa: la primera compila con TypeScript y esbuild; la final solo lleva el JS ya
# empaquetado (dependencias incluidas), sin TypeScript ni devDependencies ni node_modules.

FROM node:22-alpine AS construir
WORKDIR /repo

# Dependencias primero: la capa se reutiliza mientras no cambie el lockfile.
COPY backend/package.json backend/package-lock.json backend/
RUN npm --prefix backend ci

# Codigo: las reglas compartidas y el backend.
COPY src/lib src/lib
COPY backend backend
RUN npm --prefix backend run build

FROM node:22-alpine AS final
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app

# Incluye dist/migrations, que es donde las busca `node dist/migrar.js`.
COPY --from=construir /repo/backend/dist ./dist

# Usuario sin privilegios que trae la imagen de Node (uid 1000).
USER node
EXPOSE 8080
CMD ["node", "dist/servidor.js"]
