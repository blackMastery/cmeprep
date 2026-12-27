# NCLEX walkthrough video

`record.mjs` drives the app with Playwright's screencast API and saves
`out/nclex-walkthrough.mp4` (1280×800). `out/` is not in git.

It creates one demo exam, an admin, a student and invented questions in your
**local** Supabase, and removes them when it finishes or fails. It refuses to run
against any other Supabase.

## Record it

You need the local Supabase stack running, `.env` filled in, and ffmpeg.

```bash
npm install
npx playwright install chromium

# Terminal 1: a production build, so no page compiles on camera.
# The preload blocks every outside service (OpenAI, PayPal, email).
npm run build
NODE_OPTIONS="--require $PWD/tests/api/no-network.cjs" EMAIL_TRANSPORT=log npx next start

# Terminal 2
node scripts/walkthrough/record.mjs --fast   # check every step first, about 15 seconds
node scripts/walkthrough/record.mjs          # record
```

If a step fails, `out/failed-<part>.png` shows the screen at that moment. If a run
is killed, `node scripts/walkthrough/record.mjs --clean` removes what it left.

## Change it

- **Captions, order and pacing:** `record.mjs`. Each part is one function, and
  `say`, `chapter` and `click` set the timing.
- **Questions and the uploaded spreadsheets:** `demo-data.mjs`.

The admin part records first because the student then takes the case it publishes.
