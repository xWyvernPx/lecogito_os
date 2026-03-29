# ── Stage 1: Build Astro (public pages) ──────────────────────────────────────
FROM node:22-alpine AS astro-builder

RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /build

# Copy only what's needed for astro build
COPY astro/package.json astro/pnpm-lock.yaml* ./astro/
RUN cd astro && ([ -f pnpm-lock.yaml ] && pnpm install --frozen-lockfile || pnpm install)

# Copy shared files that Astro imports
COPY types/ ./types/
COPY theme/ ./theme/
COPY services/ ./services/
COPY lib/ ./lib/
COPY config/ ./config/

# Copy Astro source
COPY astro/ ./astro/

RUN cd astro && pnpm run build


# ── Stage 2: Build Vite SPA (interactive tools) ───────────────────────────────
FROM node:22-alpine AS vite-builder

RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /build

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Don't rebuild astro inside vite — only build Vite app
RUN pnpm run build:vite


# ── Stage 3: Runtime — nginx serving both apps ────────────────────────────────
FROM nginx:1.25-alpine AS runtime

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Copy custom nginx config
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Copy Astro static files → /usr/share/nginx/html/astro
COPY --from=astro-builder /build/astro/dist /usr/share/nginx/html/astro

# Copy Vite SPA → /usr/share/nginx/html/app
COPY --from=vite-builder /build/dist /usr/share/nginx/html/app

# Verify both builds produced output
RUN test -f /usr/share/nginx/html/astro/index.html && \
    test -f /usr/share/nginx/html/app/index.html && \
    echo "Both builds verified"

EXPOSE 80

# Nginx runs in foreground by default with the official image
CMD ["nginx", "-g", "daemon off;"]
