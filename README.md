<p align="center" >
    <h1 style="color:red" align="center">DUE TO CHANGES IN HOSTING SERVICE DEMO MIGHT HAVE ISSUES WORKING CORRECTLY 🤖🔥</h1>
</p>
<p align="center" >
    <img src="./apps/web/src/assets/quickpase-icon.svg" width="200px">
    <h1 align="center">Quickpaste</h1>
</p>

<p align="center">
    Demo application providing a service for easy sharing text/code snippets.<br>
    Aviable at <a href="https://quickpaste.rekomo.me">quickpaste.rekomo.me</a>
</p>

---
# About

Technologies used:

- <img src="https://img.shields.io/badge/JavaScript-282C34?logo=javascript&logoColor=F7DF1E" alt="JavaScript logo" title="JavaScript" height="25" /> <img src="https://img.shields.io/badge/TypeScript-282C34?logo=typescript&logoColor=3178C6" alt="TypeScript logo" title="TypeScript" height="25" />
- <img src="https://img.shields.io/badge/Express-282C34?logo=express&logoColor=FFFFFF" alt="Express.js logo" title="Express.js" height="25" />
- <img src="https://img.shields.io/badge/Nuxt 4-282C34?logo=nuxtdotjs&logoColor=00DC82" alt="Nuxt.js logo" title="Nuxt.js" height="25" /> <img src="https://img.shields.io/badge/Vue 3-282C34?logo=vuedotjs&logoColor=00DC82" alt="Vue.js logo" title="Vue.js" height="25" /> <img src="https://img.shields.io/badge/UnoCSS-282C34?logo=unocss&logoColor=FFFFFF" alt="UnoCSS logo" title="UnoCSS" height="25" /> <img src="https://img.shields.io/badge/Pinia-282C34" alt="Pinia logo" title="Pinia" height="25" />
- <img src="https://img.shields.io/badge/PostgreSQL-282C34?logo=postgresql&logoColor=4169E1" alt="PostgreSQL logo" title="PostgreSQL" height="25" /> <img src="https://img.shields.io/badge/S3-282C34?logo=amazons3&logoColor=569A31" alt="S3 logo" title="S3" height="25" />
- <img src="https://img.shields.io/badge/Docker-282C34?logo=docker&logoColor=2496ED" alt="Docker logo" title="Docker" height="25" />
- <img src="https://img.shields.io/badge/Github Actions-282C34?logo=githubactions&logoColor=2088FF" alt="Docker logo" title="Docker" height="25" />

  


# Project setup

Before startring to work with the project setting env varibles is required.

>  Note: *fill empty varibles with own values*

  
<details>
  <summary>apps/api/dev.env</summary>

  ```
  AWS_ACCESS_KEY_ID=
  AWS_SECRET_ACCESS_KEY="secretDEVkey"
  AWS_BUCKET_NAME="quickpaste"
  AWS_REGION="eu-north-1"
  AWS_ENDPOINT="http://storage:4566"

  PG_HOST="db"
  PG_PORT="5432"
  PG_DB_NAME="quickpaste"

  ```
</details>
<details>
  <summary>apps/auth/dev.env</summary>
  
  ```
  JWT_SECRET_KEY=
  PG_HOST="db"
  PG_PORT="5432"
  PG_DB_NAME="quickpaste"
  ```
</details>
<details>
  <summary>apps/web/dev.env</summary>

  ```
  NUXT_HOST=0
  NUXT_PORT=3000

  # no '/' at the ends of links
  INTERNAL_GATEWAY_ADDRESS="http://localhost:8080"
  INTERNAL_API_ADDRESS="http://localhost:4000"
  AUTH_SERVICE_ADDRESS="http://localhost:4001"
  WEB_ADDRESS="http://localhost:8080"

  GITHUB_CLIENT_ID=
  GITHUB_CLIENT_SECRET=

  # https://docs.hcaptcha.com/#integration-testing-test-keys
  HCAPTCHA_SITEKEY="10000000-ffff-ffff-ffff-000000000001"
  ```
</details>
<details>
  <summary>dev.env</summary>

  ```
  # local folders
  LOCAL_DEV_STORAGE="./.dev_storage/localstack_data"
  LOCAL_DEV_DB="./.dev_storage/postgress_data"

  # exposed ports on to local machine, if changed also change ports in web configuration
  API_PORT=4000
  AUTH_PORT=4001
  GATEWAY_PORT=8080
  WEB_PORT=8081

  # db config
  POSTGRES_USER=
  POSTGRES_PASSWORD=
  ```
</details>

# Working with project
After setting up is finished run
```bash
sudo make dev-up
```
to start the docerized services. And after that run
```bash
cd apps/web
pnpm run dev
```
To start the Nuxt web server. 
*Nuxt has to be run separatly on local machine due to issues with hot realoading when contenarized during development*


# Deployment

The server is too weak to build the application, so nothing is built there and build output isn't kept in the repository:

1. Merging a pull request from `main` to `release` starts the Deploy workflow.
2. A GitHub runner runs the tests, builds Docker images and pushes them to the GitHub registry (`ghcr.io`), tagged with the commit SHA.
3. The self-hosted runner on the server downloads the images, starts them and removes the old ones.

The images are built for x86-64. The server needs only Docker with Compose and the runner.

**To go back to an older version** run the Deploy workflow manually with the full SHA of a commit that was deployed before. 
The Restart workflow restarts the version that is currently deployed, with current secrets.

`make prod-build` builds the same images locally.

# Tests

Tests don't need Docker or any env files. They start their own Postgres and a fake S3 server.

```
pnpm install --shamefully-hoist
pnpm test                     # api, auth and web components
pnpm --filter api test        # only one app
```

End-to-end tests build the whole app, run it on port 8190 with a fake GitHub login and click through it in a browser.

```
pnpm --filter e2e exec playwright install chromium firefox   # once, and after updating Playwright
pnpm test:e2e
pnpm test:e2e account.spec.ts                        # only one file
```

Logs of the services are in `packages/e2e/node_modules/.cache/logs`.
