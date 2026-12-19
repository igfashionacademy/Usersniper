# Username checker

All files sit in one folder. No sub folders.

## Files

- index.html - the page
- styles.css - the look
- config.js - settings you can edit
- generator.js - makes random names
- checker.js - checks a name
- export.js - copy and download
- app.js - runs everything
- worker.js - the Cloudflare Worker (upload this one to Cloudflare, not to your site)

## Try it first (no setup)

1. Put all files in one folder.
2. Double-click index.html.
3. Leave it on Demo and press Start checking.

Demo results are fake. They only show how the page works.

## Make it check for real

The Worker is already deployed (username-checker-proxy) and its URL is already set in config.js, so you can skip straight to Live mode. The steps below are only needed if you want to redeploy it yourself.

Browsers cannot talk to Discord directly, so a small Worker sits in the middle.

1. Log in to Cloudflare and open Workers and Pages.
2. Press Create, then Create Worker, then Deploy.
3. Press Edit code.
4. Delete everything, paste the content of worker.js, then press Deploy.
5. Copy the Worker URL (it ends with workers.dev).
6. Open config.js and paste the URL between the quotes after workerUrl.
7. Open index.html again, switch to Live, and press Start checking.

You can also paste the URL into the Worker URL box on the page instead of editing config.js.

## Put it online (GitHub Pages)

1. Make a new GitHub repository.
2. Upload every file except worker.js into the main level of the repository.
3. Go to Settings, then Pages, choose the main branch, and save.
4. Optional: in your Worker, open Settings, then Variables, and add ALLOWED_ORIGIN with your site address, for example https://yourname.github.io

## Good to know

- Discord has no official public API for this check. The Worker uses an unofficial endpoint, so it can change or stop working at any time.
- Keep the delay at 1500 ms or higher. If Discord answers with a rate limit, the page waits and slows down by itself.
- Names that could not be verified stay PENDING. Press Retry pending to try them again.
- Names are random, so the same name is never checked twice in one session.
