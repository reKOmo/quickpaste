FROM node:24.22-alpine3.24 AS base

RUN npm i -g yalc
RUN npm i -g workspace-to-yalc

COPY ./tsconfig.json ./tsconfig.json
COPY ./uno.config.ts ./uno.config.ts
COPY ./nuxt.config.ts ./nuxt.config.ts
COPY ./package.json ./package.json

FROM base AS production
COPY ./.yalc ./.yalc
COPY ./.output ./.output
RUN npm install --only=prod