FROM node:20-alpine
WORKDIR /app
COPY package.json server.js ./
RUN mkdir -p /data/buckets && chown -R node:node /app /data
USER node
EXPOSE 9000
CMD ["node", "server.js"]
