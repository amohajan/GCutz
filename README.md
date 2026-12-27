# G-Cutz Saloon: chair rental booking site

## Setup (about 30 minutes)
1. Create a free project at supabase.com. In **SQL Editor**, paste and run all of `supabase/schema.sql`.
2. In Supabase, **Project Settings > API**: copy the Project URL and anon key.
3. Copy `.env.local.example` to `.env.local` and paste both values in.
4. Install Node.js (LTS), then in this folder run:
   ```
   npm install
   npm run dev
   ```
   Open http://localhost:3000.
5. Create your own account on the site (Log in > Create account).
6. Make yourself the admin: in Supabase SQL Editor run
   `insert into admins (user_id) select id from auth.users where email = 'YOUR-EMAIL';`
   The Admin link then appears in the menu.
7. Replace placeholders: phone and email in `lib/shopConfig.js`; shop photo in `app/page.js` (put the image in `/public`).
8. Deploy: push to GitHub, import the repo in vercel.com, add the two env vars, and click Deploy.

## Changing things later
- Hours, address, contact details: `lib/shopConfig.js` AND the `v_open_hour` / `v_close_hour` lines in `create_booking` in the SQL.
- Prices: `lib/shopConfig.js` (display) AND `create_booking` in the SQL (the real charge). Re-run the function in SQL Editor after editing it.
- Email confirmations: Supabase email confirmation is on by default. Turn it off under Authentication > Providers > Email while testing.

## Clash tests
Two browsers, two accounts: same chair + same time (second must fail); back-to-back slots (both succeed); overlapping slots (fail); weekly/monthly blocks hourly on that chair; Sunday (rejected); full day not at 10 AM (not offered); cancelled slot frees up again.

Payments are "pay at the shop" for now; Stripe can be added later.

## Hosting on Netlify (free address, no custom domain)
1. Push this folder to GitHub, then in Netlify: Add new project > Import an existing project > GitHub > gcutz-site.
2. Add three environment variables before deploying:
   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SITE_URL (your netlify.app address).
3. Optional: Site configuration > Change site name, e.g. gcutz-saloon -> https://gcutz-saloon.netlify.app
4. In Supabase > Authentication > URL Configuration, set Site URL to that same address.
