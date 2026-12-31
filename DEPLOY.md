# Putting Rookvanta online (free)

GitHub keeps the code. Cloudflare builds it and runs it: one Worker serves the website and the game rooms.

## You need

- A GitHub account.
- A Cloudflare account on the **Free** plan.
- Optional: your own domain. Without one you get `https://rookvanta.<your-subdomain>.workers.dev`.

## 1. Put the code on GitHub

Unzip the project. On github.com choose **New repository**, name it `rookvanta`, and create it empty
(no README). Then, inside the unzipped `rookvanta` folder:

    git init
    git add .
    git commit -m "Rookvanta"
    git branch -M main
    git remote add origin https://github.com/YOUR-NAME/rookvanta.git
    git push -u origin main

`package.json`, `wrangler.jsonc` and `worker/` must be at the top level of the repository.
`node_modules` and `dist` are left out on purpose. If you upload through the GitHub website instead,
do not upload those two folders.

## 2. Connect Cloudflare

1. In the Cloudflare dashboard open **Workers & Pages** and choose **Create application**.
2. Choose to import a repository, connect GitHub, and pick `rookvanta`.
3. Set:
   - Project name: `rookvanta` (it must match `name` in `wrangler.jsonc`)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
4. Choose **Deploy**. The first deploy also creates the Durable Object. There is no database to set up
   and no secret or environment variable to add.

The first time you use Workers, Cloudflare asks you to choose your `workers.dev` subdomain.
Button names in the dashboard change from time to time.

Every later push to `main` deploys by itself.

### Without GitHub, from your computer

Needs Node.js 22 or newer.

    npm install
    npx wrangler login
    npm run deploy

## 3. Check it

Open your address, choose **Play Online**, create a party code, then join it from a phone.

## Your own domain (optional)

In the Worker's **Settings**, under **Domains & Routes**, add a custom domain that is on your Cloudflare account.

## Cost

The Free plan includes 100,000 requests a day, and SQLite-backed Durable Objects, which this project uses.
If a daily limit is reached, online play stops with errors until it resets at 00:00 UTC; on the Free plan
you are not billed. Current limits: https://developers.cloudflare.com/durable-objects/platform/pricing

## Trying it on your own computer first

    npm install
    npm run online

Open http://localhost:8787 in two different browsers (or one normal and one private window).
