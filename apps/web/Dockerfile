FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci -w apps/web -w packages/shared --include-workspace-root=false
COPY packages/shared packages/shared
COPY apps/web apps/web
EXPOSE 5173
CMD ["npm", "run", "dev", "-w", "apps/web"]
