# G-Cutz Saloon

Website for renting barber chairs at 220 N Broad Street, Lansdale, PA, with a small product shop.

- Barbers see which of the 9 chairs are free and book by the hour, half day, full day, week or month.
- Yearly rentals go to the owner through a contact form.
- Customers reserve products online and pay at pickup.
- The owner signs in at `/owner` to see and cancel bookings, block a chair, handle orders and requests, and change product prices and stock.

Plain HTML, CSS and JavaScript, Netlify Functions, and Netlify Database (Postgres). There is no build step.

## Put it online

1. **GitHub.** Create an empty repository, then from this folder:

   ```sh
   git init -b main
   git add .
   git commit -m "G-Cutz Saloon website"
   git remote add origin https://github.com/YOUR-NAME/g-cutz-saloon.git
   git push -u origin main
   ```

   No command line? On the empty repository's page choose **uploading an existing file** and drag in everything inside this folder. Hidden files such as `.gitignore` may not come along, which is fine for this route.

2. **Netlify.** Choose **Add new project > Import an existing project**, then pick the repository. Settings come from `netlify.toml`.
3. **Owner password.** Before deploying, add an environment variable named `ADMIN_PASSWORD` with a long password. Without it the owner page stays off. If you add it later, redeploy.
4. **Deploy.** Netlify sees the `@netlify/database` package, creates the database and runs the files in `netlify/database/migrations`. The deploy log should mention Netlify Database.

Netlify Database needs a credit-based Netlify plan. If the deploy log says the database feature is not available, change the plan under billing.

After that, every push to `main` updates the live site.

## Before opening: things to replace

Everything in this table is in `public/shop-config.js`, which both the pages and the booking backend read.

| Setting | Now | Status |
| --- | --- | --- |
| `phone`, `email` | `(000) 000-0000`, `owner@example.com` | Placeholder |
| Weekly price | $250 | Placeholder |
| Opening hours | Monday to Saturday, 9 AM to 7 PM | Assumed |
| Hourly rentals | 1 to 3 hours, since 4 hours costs less as a half day | Assumed |
| How far ahead | 180 days | Assumed |

Also check the "Here when you arrive" list in `public/index.html`. Products, prices and stock are samples. The images in `public/images` are 3D renders, not photos of the shop; replace them with photos of the same file name.

## The look

Each chair has its own pattern in `public/images/patterns` (`1.svg` to `9.svg`): block print, phulkari, papel picado, Talavera, seigaiha, window lattice, kente, quilt star and barber stripe. They are original drawings inspired by those traditions. The same pattern marks the chair on the home page and the booking board. Names are in `public/index.html`; colors are at the top of `public/assets/site.css`. The headline is the `<h1>` in `public/index.html`.

The greeting strip uses tiny font files (`hello-*.woff2`) that contain only the letters shown. If you change a greeting, remove its `@font-face` line or make a new font file, or some letters may look different.

## How double-booking is prevented

The `bookings` table has a Postgres exclusion constraint, `no_double_booking`: two confirmed bookings for the same chair can never overlap. The database checks it at the moment of saving, so it holds even if two barbers press the button at the same instant. The second one is told the chair was taken and sees an updated board. The board also refreshes every 20 seconds.

Prices and times are worked out on the server. Product stock is protected the same way, so the last item can't be sold twice.

## Good to know

- **No payments online.** Barbers and customers pay at the shop.
- **No emails or texts are sent.** The booking code is shown on screen, and the owner checks `/owner` for new bookings.
- **Weekly** is 7 days in a row. **Monthly** runs to the day before the same date next month.
- Barbers can cancel with their code and email until the rental starts.
- Netlify deploy previews get a copy of the live data. Be careful who you share preview links with.

## Work on it locally

Needs Node 20.12.2 or newer.

```sh
npm install
npm install -g netlify-cli
cp .env.example .env        # then set a password in it
netlify dev                 # leave running
npm run migrate             # in a second terminal, first time only
npm test
```

## Changing the database

Never edit a migration that has already been deployed. Add a new file with a later number. For example, to add a tenth chair, create `20270201090000_add_chair_10.sql` containing `INSERT INTO chairs (id) VALUES (10);` and set `CHAIR_COUNT` to 10.
