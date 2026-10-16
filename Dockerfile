# --- Stage 1: Build Backend Production Dependencies ---
FROM node:20-alpine AS backend-builder
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm ci --only=production

# --- Stage 2: Build Frontend React Assets ---
FROM node:20-alpine AS frontend-builder
WORKDIR /usr/src/app
COPY dashboard/package*.json ./dashboard/
RUN cd dashboard && npm ci
COPY dashboard/ ./dashboard/
RUN cd dashboard && npm run build

# --- Stage 3: Final Production Release ---
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /usr/src/app

# Copy built backend node_modules and code
COPY --chown=node:node --from=backend-builder /usr/src/app/node_modules ./node_modules
COPY --chown=node:node . .

# Copy compiled frontend assets
COPY --chown=node:node --from=frontend-builder /usr/src/app/dashboard/dist ./dashboard/dist

# Expose server port
EXPOSE 3000

# Set non-root container user
USER node

# Start script
CMD ["node", "index.js"]
