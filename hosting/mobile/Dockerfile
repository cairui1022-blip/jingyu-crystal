FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY api ./api
USER node
CMD ["node", "server.mjs"]
