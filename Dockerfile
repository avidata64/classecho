FROM node:20-alpine
WORKDIR /app
# No npm dependencies: nothing to install.
COPY package.json ./
COPY server ./server
COPY public ./public
RUN mkdir -p /data && chown -R node:node /data /app
ENV PORT=3000 DATA_DIR=/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/api/state >/dev/null || exit 1
CMD ["node", "server/server.js"]
