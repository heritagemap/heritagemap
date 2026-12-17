# Build stage
FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
ENV NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=$NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
RUN npm run build

# Runtime stage (Next.js standalone)
FROM node:24-slim
WORKDIR /app
# PORT=8080: YC Serverless дialит этот порт (проверено echo-контейнером); image-ENV перекрывает инжект платформы
ENV NODE_ENV=production PORT=8080 HOSTNAME=0.0.0.0

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000
# sh -c: задаём HOSTNAME внутри контейнера поверх инжекта платформы (иначе server.js биндится на hostname контейнера)
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 node server.js"]
