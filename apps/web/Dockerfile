# PRODUCTION - built by `make prod-build`. The output contains everything it needs
FROM node:24.22-alpine3.24 AS production

WORKDIR /home/app

COPY ./.output ./.output
CMD ["node", ".output/server/index.mjs"]
