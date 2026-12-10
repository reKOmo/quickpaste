# DEV
FROM node:24.22-alpine3.24 AS dev

RUN npm i -g yalc
RUN npm i -g workspace-to-yalc

WORKDIR /home/app

COPY ./tsconfig.json ./tsconfig.json
COPY ./package.json ./package.json

#resolve local packages
COPY ./src ./src
RUN workspace-to-yalc --file
RUN npm install

# PRODUCTION - packed by `make prod-build`
FROM node:24.22-alpine3.24 AS production

WORKDIR /home/app

COPY ./.deploy ./
CMD ["node", "."]
