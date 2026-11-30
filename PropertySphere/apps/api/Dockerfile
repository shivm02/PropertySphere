FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json tsconfig.json vitest.config.ts ./
RUN npm install
COPY --from=builder /app/dist ./dist
COPY src ./src
RUN mkdir -p /app/docs
EXPOSE 4000
CMD ["node", "dist/index.js"]
