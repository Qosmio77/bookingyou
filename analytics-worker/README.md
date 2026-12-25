# BookingYou website measurement

Cloudflare Web Analytics measures public pageviews. The shared generator inserts its existing manual tag on all 97 marketing and policy documents. Keep automatic injection off on the domain. The 95 marketing documents also load the interaction counter. The private booking form only loads the counter. No tracker belongs on the admin or demo sites.

The Worker receives POST requests at the exact HTTPS route `bookingyou.app/_by/event`. It needs a proxied apex. It adds one to a daily Hong Kong counter keyed by event, target, page family, language and test flag. No cookies, persistent identifiers, merchant identifiers, paths, booking data, or query parameters go into D1. Cloudflare processes the network request as the website proxy. The counter respects GPC and Do Not Track. Count actions, never infer unique people or successful transactions. Allowlisted public events can still be automated.

| Event | Target | Meaning |
|---|---|---|
| download_clicked | ios / android | Open a store listing |
| download_opened | section | Follow a download anchor only |
| pricing_clicked | page / section | Follow a pricing page link or a section link |
| pricing_viewed | page / section | A visible pricing page or at least 10% of a pricing or pricing-and-confirmation section, once per document |
| billing_changed | month / year | Switch the POS pricing period |
| booking_guide_clicked | qr / customer / web | Open instructions |
| booking_clicked | start / submit | First service selection per page or submit attempt before validation. Booking management links are excluded |

Use Cloudflare D1 console on `bookingyou-web-events` with [weekly.sql](weekly.sql). Alternatively run the following from the repository root using an authorized Cloudflare account.

```sh
wrangler d1 execute bookingyou-web-events --remote -c analytics-worker/wrangler.toml --file analytics-worker/weekly.sql
node --test analytics-worker/*.test.mjs
```

For manual testing, append `#by-qa` on initial load of each page. It separates D1 events for that document only. Web Analytics can still count page loads. Do not send real booking forms for testing. The GitHub Pages build publishes only docs. Deploy Worker code independently with Wrangler after running tests. Apply migrations to the separate counters database before deploying a new schema.
