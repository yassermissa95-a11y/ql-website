# QL Website

Website and working preview of **QL Costing** by QL Hospitality Group.

- `index.html`: the website (marketing pages, Recipe Books, request demo, sign up, log in).
- `app/`: the logged-in QL System built from the QL costing templates. See `SYSTEM.md`.
- `netlify.toml`: tells Netlify to serve this folder with no build step.

Every push to `main` deploys automatically once the repository is linked to the Netlify site.

The forms, login and billing are a preview only: data stays in the visitor's browser and nothing is sent yet.

## Demo requests

The **Request a demo** form uses Netlify Forms (form name `demo-request`). On hospitalityql.com or a `*.netlify.app` address, submissions are posted to Netlify and appear under **Forms** in the Netlify site; set up an email notification there. Anywhere else (for example a preview) the form runs in preview mode and sends nothing.
commit changes update
