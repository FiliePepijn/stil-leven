# stilleven

Cloudflare Worker + Durable Object (SQLite) + static assets.

Missing from the rebuild (add to `public/`): `bricolage.ttf` (font). `de-heem.jpg` is the Rijksmuseum image reused from the previous version of this repo.
`public/bouquet.js` was rewritten from scratch, so the vase and flower layout will differ from the original.

    npx wrangler dev
    npx wrangler deploy
