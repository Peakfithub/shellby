# Daily ready-made batch: playbook

Goal: add new ready-made case designs to shellby.shop/cases.html in **one run a day** (target: 1,000 total). Each one is a
seamless pattern from Creative Fabrica (owner's All Access yearly subscription, **Full POD only**).

## Rules (do not skip)
- Download only products whose page says **"Commercial & Full POD usage allowed"**. `find_main_download.js`
  returns `NOPOD` otherwise. Never click when it does.
- Never put these designs in the "Choose a design" picker (licence forbids letting customers pick backgrounds).
- Print tiles (1200 px) are private: upload them to `/home/rvspalsh/shellby-app/data/readymade/` on the
  server, and **never commit them**. The GitHub repo is public; only the 480×960 previews go in git.
- Skip: brands, logos, characters, celebrities and fandom references (e.g. "eras", team names), patterns with words or
  lettering, sparse or near-empty patterns, mockups or "thank you" cards, anything with a **visible seam**
  (contact sheet marks seam scores in red; check borderline ones by eye).
- Don't re-use a Creative Fabrica product already in `config/readymade.json` (`source.product_id`).
- Pick new themes each day (see `themes.json`) and log the themes you used there.

## Steps
1. **Tools**: Claude in Chrome (owner's Chrome, signed in to Creative Fabrica) plus the device bridge
   (`mcp__remote-devices__*`, Downloads folder). Clone the repo: `Peakfithub/shellby`.
2. **Search** 6–10 themes: `https://www.creativefabrica.com/search/?query=<theme>%20seamless%20pattern&hasPod=true`,
   run `collect_search.js`. Skip tumbler wraps, PNG clipart and 3D wraps. Aim for about 30 products (bundles give several designs each).
3. **Download** each product: navigate, wait 3s, run `find_main_download.js`, wait 1s, then if it returned
   `300 …` left-click (793, 300), and wait 2s. Batch 10 products per `browser_batch` call. The first run of the day may
   need Chrome's "allow multiple downloads" for creativefabrica.com (already allowed on 2026-12-21).
4. **Extract on the PC** (device_bash): copy `extract_on_device.py` to the PC (write it with a heredoc) and run
   `python3 extract_on_device.py batchYYYYMMDD <last zip of the previous batch>` (use `ls -t ~/mnt/Downloads/*.zip`
   to find the newest zip before today's downloads). Downloads has write access for "Shellby Designs".
5. **Review**: stage the `batchYYYYMMDD_sheet*.jpg` + `.json` with device_stage_files, view them, and choose about 70
   images. Give each a short, original, appealing name and a category (reuse existing categories when they fit).
6. **Stage only the picked images** (device_stage_files, ≤50 per call), then run
   `python3 build_batch.py picks.json "<staged dir>" <repo> <print-out-dir>`, then `python3 make_mockups.py <repo>` and `python3 tools/readymade/describe.py` (each new design's own colors + keyword description for Google Shopping) (case-shaped
   product photos for Google Shopping, public/readymade/mock/). View the mockups: any thin line across a case means a seam; drop that design.
7. **Commit and push** previews and `config/readymade.json` (never print tiles). Message: "Ready-made daily YYYY-MM-DD: N designs".
8. **Publish**: open cPanel through my.hosting.com → Products → cPanel Shared Hosting rvspalsh.com → "Login to Control Panel"
   (or an open cPanel tab). Go to the File Manager upload page for data/readymade, run `cpanel_bulk_upload.js` (this also pulls
   the code), then `file_upload` the print tiles to the "Claude bulk upload" input in ≤3.7 MB groups, checking `window.__upResult`.
   No app restart is needed. **If hosting.com or cPanel asks for a password or 2FA code, stop there.** Never type passwords;
   leave everything prepared and tell the owner to sign in so the upload can be finished.
9. **Verify** at https://shellby.shop/api/readymade (cloud browser) that the count went up, and that the new designs show on /cases.html.
10. **Report** to the owner: how many designs were added, the new themes, the new total, and anything skipped or left to finish.

## Google Shopping
The feed https://shellby.shop/feeds/google-merchant.xml builds itself from config/readymade.json (only designs whose print
tile is on the server). Each design also gets a page at /case/<id>. Merchant Center fetches the feed daily, so new designs
show up in Google Shopping on their own once they are live. Commit the mockups with the previews.

## Pace and download limits (owner's choice, 2026-12-23: one run a day, at most 12 downloads)
- On 2026-12-23 Creative Fabrica showed "We see an unusually high volume of downloads on your account. Please verify you
  are human" after about 40 downloads in 18 hours. So: **one run a day, at most 12 downloads per run**, big bundles only
  (10+ patterns; extract_on_device.py keeps up to 12 good images per bundle). Never speed up the clicks.
- Bundles often contain each design twice (JPG and PNG folders): keep only one of each.
- If Creative Fabrica shows a warning, a CAPTCHA or "verify you are human" page, a rate-limit page or asks you to sign in
  again: stop downloading at once, never try to solve or get around it, finish the batch with what's downloaded, and tell
  the owner in the notification. Don't retry.
- Stop adding Creative Fabrica designs once config/readymade.json has 1,000 designs; then report it and do nothing else.
- New category? Add its Spanish name to CATS in tools/i18n/build.py and run `python3 tools/i18n/build.py`.
