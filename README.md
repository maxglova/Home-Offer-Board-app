# Offer Board

A private, read-and-track view of the Denver home search Sheet: ranked listings, live what-if payments, alerts, and a disqualify/restore flow that writes back to the Sheet.

Built with Next.js, Tailwind CSS and a Google Apps Script endpoint. Without configuration it runs on invented sample data.

## Run locally

```bash
npm install
```

```bash
npm run dev
```

`npm test` covers the payment math, Sheet parsing, alerts, and the Apps Script code against an in-memory spreadsheet.

## Connect the Sheet

1. Open the Sheet, then **Extensions > Apps Script**. Start from the Sheet's own menu, because the script reads whichever Sheet it is attached to. Replace the default code with [`apps-script/Code.gs`](apps-script/Code.gs).
2. In **Project Settings > Script properties**, add `API_TOKEN` with a long random value (`openssl rand -hex 32` makes one).
3. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Copy the URL ending in `/exec`. "Anyone" is needed so the server can reach it; requests without the token are refused.
4. Copy `.env.example` to `.env.local` and fill in the values.

After editing `Code.gs`, use **Deploy > Manage deployments > Edit > New version**; saving alone does not update the live endpoint.

If the `Status` column has a dropdown that rejects other values, add `Disqualified` to it.

## Deploy to Vercel

Import the repository and set these environment variables:

| Variable | Value |
| --- | --- |
| `APPS_SCRIPT_URL` | The `/exec` URL |
| `APPS_SCRIPT_TOKEN` | Same value as `API_TOKEN` |
| `APP_PASSWORD` | Password for the site (any username) |
| `GOOGLE_MAPS_API_KEY` | Optional. Turns on Street View photos |

The token stays on the server. Once the Sheet is connected, a production deployment refuses to serve anything until `APP_PASSWORD` is set, because otherwise anyone with the link could read the board and write disqualifications.

### Street View photos

In [Google Cloud Console](https://console.cloud.google.com/), create a project with billing enabled, enable **Street View Static API**, and create an API key restricted to that API. The key stays on the server. Set a daily quota on the API to cap what it can cost.

## How it reads and writes

- Columns are found by header name, so they can be reordered. Assumptions are read from `B3:B7`.
- The `Excluded & Secondary` tab is not used.
- The listing link comes from the hyperlink on `Property`, otherwise from a `Listing URL` column.
- Rank, fit rating, pros and risks come from the Offer Board when it has those columns, otherwise from the fit tab.
- The fit tab is joined by MLS # if it has that column, otherwise by address. Mismatches are listed in the app under "Sheet items to check".
- Home type comes from a `Home Type` column if you add one to the Offer Board, otherwise from the wording of the notes (ranch, townhome, bi-level and so on).
- Photos come from a `Photo URL` column if you add one, otherwise from Google Street View by address. If the browser cannot load a photo from Realtor.com, Zillow or Redfin's image hosts, the app's server fetches it instead. Homes with no photo show an outline house marked "No photo link" or "Photo blocked". The page footer shows the running version and how many photo links were found.
- Rank is renumbered `#1` to `#N` over active listings, in the Sheet's order.
- What-if changes stay in the browser. Max price scales tax with price at the listing's effective rate, like the Sheet's `Max @` column.
- A trigger alert uses the first price in the `Trigger` or `Target Offer` cell. A trigger with no price in it never alerts.
- The rate alert compares `B3` with the most recent different rate in `Rate & Change Log`, using only the benchmark marked `(Primary)` when there is one. "Pending" counts as under contract.
- Disqualify sets `Status`, `Disqualified`, `Disqualify Reason` and `Disqualified Date` (the last three columns are created on first use) and appends a log row. If those columns are later removed, the reason and date are read from the log. Restore sets `Status` to `Active`, whatever it was before.
