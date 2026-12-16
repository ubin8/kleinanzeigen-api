FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/rest-server/package.json ./packages/rest-server/package.json
RUN npm install --global npm@11.21.3 && npm ci --strict-allow-scripts
COPY scripts/clean-dist.mjs ./scripts/clean-dist.mjs
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
COPY packages/rest-server/tsconfig.json packages/rest-server/tsconfig.build.json ./packages/rest-server/
COPY packages/rest-server/src ./packages/rest-server/src
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/rest-server/package.json ./packages/rest-server/package.json
RUN npm install --global npm@11.21.3 && npm ci --omit=dev --strict-allow-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/packages/rest-server/dist ./packages/rest-server/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/v1/health').then((r) => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
ENTRYPOINT ["node", "packages/rest-server/dist/server.js"]
