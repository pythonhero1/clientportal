# Oderinde Stephen — Client Portal (web)

A static Astro site hosted on Cloudflare Pages, following the structure of the main website
(`pythonhero1/Oderinde-Stephen-Website`). The portal screens are React components rendered in the
browser as Astro islands. All data comes from the NestJS API in `apps/api`, hosted on Render.

## Start locally

Use Node.js 22.12 or newer. From the repository root, start the database, API and site in three
terminals:

```sh
node ../local-db/start.js               # local PostgreSQL (see the folder next to this repo)
npm run dev:api                          # API on http://localhost:3000
npm run dev:web                          # portal on http://localhost:5173
```

The dev server proxies `/api` and the messaging socket to the local API. Astro runs it in the
background: `npx astro dev status` shows it, `npx astro dev stop` stops it. The dev server does not
read `public/_redirects`; use `npx wrangler pages dev dist` after a build to test those rules.

## Project structure

| Location                         | Purpose                                                             |
| -------------------------------- | ------------------------------------------------------------------- |
| `src/content/pages.json`         | Every portal address, its browser title and group (auth/client/admin) |
| `src/pages/[...path].astro`      | Generates one static page per entry in `pages.json`                 |
| `src/pages/404.astro`            | Unknown addresses; the portal shows its own not-found screen        |
| `src/layouts/PortalLayout.astro` | Shared document: fonts, favicon, theme before first paint, noindex   |
| `src/config/site.json`           | Portal name, origins (portal, website, API) and indexing switch      |
| `src/App.tsx`                    | The React portal island (router, theme, toasts)                     |
| `src/routes/AppRoutes.tsx`       | Screen routing inside the island                                    |
| `src/features/`                  | Screens by area: auth, dashboard, projects, files, invoices, …      |
| `src/components/ui/`             | Shared buttons, cards, inputs, dialogs, badges                      |
| `src/layouts/`                   | App shell (sidebar, top bar) and sign-in layout                     |
| `src/services/`                  | API, Clerk and messaging-socket clients                             |
| `src/styles/tokens.css`          | Design tokens matched to the website's theme                        |
| `src/styles/fonts.css`           | Inter and Bricolage Grotesque, hosted locally as on the website     |
| `public/_redirects`              | Cloudflare address rules (old `/owner` links, project id addresses)  |
| `public/_headers`                | Cloudflare caching and security headers; the portal is never indexed |
| `wrangler.jsonc`                 | Cloudflare Pages project settings                                   |

## Design

Colours, type and surfaces follow the website (`src/styles/theme.css` there): midnight, electric
blue, indigo and mint on a `#f6f8fc` canvas, Bricolage Grotesque headings, Inter text, 24px cards
with soft deep shadows and gradient pill buttons. Light is the default; a dark theme uses the
website's midnight colours. Screens read the semantic variables in `tokens.css`
(`--surface`, `--text`, `--primary`, …), so change colours there, not in screens.

## Add a screen

1. Build the screen in `src/features/<area>/pages/` and add its route in `src/routes/AppRoutes.tsx`.
2. Add its address and title to `src/content/pages.json` so it gets its own static page.
3. If the address contains an id, add a rewrite to `public/_redirects`, as for `/projects/*`.

## Settings

| Variable                     | Purpose                                                       |
| ---------------------------- | ------------------------------------------------------------- |
| `VITE_API_URL`               | API origin, e.g. the Render address. Empty locally (proxy).    |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key. Falls back to the test key in the code. |

Without `VITE_API_URL`, production builds call `https://api-portal.oderindestephen.com`.

## Check and publish

```sh
npm run typecheck
npm test
npm run build
npx wrangler pages dev dist     # serve the build with Cloudflare's local server
npm run deploy:preview          # manual deploy; needs `npx wrangler login`
```

`.github/workflows/deploy-portal-cloudflare-pages.yml` deploys each push to `main` that touches the
portal to the `oderinde-portal-preview` Pages project. It needs the repository secrets
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, and the variables `PORTAL_API_URL` and
`PORTAL_CLERK_PUBLISHABLE_KEY`. It does not change `portal.oderindestephen.com`.
