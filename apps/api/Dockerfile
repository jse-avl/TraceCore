FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN npm ci -w apps/api -w packages/shared --include-workspace-root=false
COPY packages/shared packages/shared
COPY apps/api apps/api
EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate -w apps/api && if [ \"$SEED_DEMO\" = \"true\" ]; then npm run db:seed -w apps/api; fi && node apps/api/src/server.js"]
