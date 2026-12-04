# Pages media

GitHub Pages serves the site and its regular assets. A Worker serves selected gallery originals, All-Out images, and guide images from the private `lufelnet-pages-media` R2 bucket using their original same-origin URLs. The selected image bytes and formats match the Git files. Gallery thumbnails and all other site routes continue through Pages. Missing R2 objects are passed to the existing origin.

## Release

1. When an image under the selected paths changes or is added, run `python scripts/build/pages-media.py publish` from the release checkout. It uses an existing Wrangler session or `CLOUDFLARE_API_TOKEN` and verifies the uploaded size and digest. It processes Git-tracked public image files and never deletes stored objects.
2. Deploy the Worker when its code or routing changes with `npx --yes wrangler@4.145.0 deploy --config _workers/pages-media/wrangler.toml`. Test with `node --test _workers/pages-media/worker.test.mjs`.
3. The Pages workflow verifies each candidate using a same-origin HEAD request and compares the Worker’s ETag and byte length to the build. It keeps unpublished candidates in Pages, blocks stale R2 copies, and stops if the resulting output reaches 1,000,000,000 bytes. Only exact matches are removed from the generated output.

For troubleshooting, run `python scripts/build/pages-media.py prepare _site --check-only` on a fresh build. It reports the projected output size with the usual source PNG exclusions and checks all candidates without changing the build directory. The Worker stays independent of the Pages release so a failed Pages deployment leaves the current site and the image routes in place.
