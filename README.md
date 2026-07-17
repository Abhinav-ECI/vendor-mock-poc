# Young Automotive — Vendor Platform Mock POC

This is a local, no-credentials-required simulation of the six vendor platforms
referenced in the dashboard project scope:

- CollisionLink
- PartsTrader
- CCC (CCC Intelligent Solutions)
- OPRA
- RepairLink
- PartsBridge

It exists so the ingestion pipeline and centralized dashboard can be built and
tested **before** real API credentials/documentation are available from the
client. Once real credentials exist, you only need to swap base URLs — the
JSON shape returned by each mock endpoint mirrors the fields called out in the
project scope (status lifecycle, SLA window, salesperson, vendor, etc.).

## Run it

```bash
npm install
npm start
```

Then open **http://localhost:3000/index.html** — it links out to all six
mock portals.

Each portal has its own login page. Any non-empty username/password will log
you in (this is a mock — there is no real authentication). After logging in
you'll see a dashboard with ~20 sample quotes/orders for that vendor, including
status, SLA window, age, salesperson, and value.

## What's simulated vs. what's real

| Aspect | This mock |
|---|---|
| Login | Accepts any non-empty credentials, issues a random bearer token |
| Data | Randomly generated but deterministic per vendor (same data each server start) |
| API shape | JSON, matching the fields discovery calls for (status, SLA, salesperson, VIN, etc.) |
| Persistence | In-memory only — restarting the server regenerates the same dataset |

## API reference (for pipeline/integration testing)

For each vendor key (`collisionlink`, `partstrader`, `ccc`, `opra`, `repairlink`, `partsbridge`):

```
POST /api/<vendor>/login
  body: { "username": "...", "password": "..." }
  returns: { token, vendor, vendorDisplayName, username }

GET /api/<vendor>/quotes
  header: Authorization: Bearer <token>
  returns: { vendor, vendorDisplayName, records: [ {...} ] }

GET /api/<vendor>/schema-sample   (no auth required)
  returns: { vendor, sample: [ first 3 records ] }
```

Record shape:

```json
{
  "id": "REP-10000",
  "type": "Order",
  "vendor": "repairlink",
  "vendorDisplayName": "RepairLink",
  "status": "Received",
  "slaWindowMinutes": 15,
  "ageMinutes": 2,
  "slaBreached": false,
  "salesperson": "R. Solis",
  "vehicleMake": "Honda",
  "vin": "1R891925154",
  "partDescription": "Fender LH",
  "destination": "Denver, CO",
  "amount": 610.91,
  "createdAt": "2026-07-14T17:49:46.595Z"
}
```

`status` values: `Received`, `Opened`, `Acknowledged`, `Fulfilled`, `Closed`
(matching the lifecycle in the project scope). `slaWindowMinutes` is one of
`15`, `30`, `60`, and `slaBreached` is precomputed for convenience.

## Adjusting the mock data

Edit `data/mockData.js` — `generateRecordsForVendor()` controls record count,
vendor-specific seed, and the pools used for status/salesperson/part/etc.
Increase `count` per vendor or add fields there as your KPI list firms up.

## Note

This is strictly a local development aid, not a real integration with any
vendor. Do not point it at, or brand it as, any production system.

## Streamlit version

You can also run a Streamlit-hosted version of this mock POC. It provides the
same vendor portals, a login UI (accepts any non-empty credentials), and a
dashboard view with ~20 deterministic records per vendor. It does not expose
the Express-style `/api/*` endpoints — instead you can download JSON directly
from the Streamlit dashboard for ingestion testing.

Run:

```bash
pip install -r requirements.txt
streamlit run streamlit_app.py
```

Open the URL printed by Streamlit (usually http://localhost:8501).

## Deploying the Express server (quick POC)

If you want to run the existing `server.js` (no code changes) as a public POC, Render is the easiest option — it runs Node apps as a web service.

1. Push this repo to GitHub.
2. Create a free account on https://render.com.
3. In Render, choose "New" → "Web Service" and connect your GitHub repo.
4. Render will detect Node. Use the defaults or set the build/start commands:

```bash
Build command: npm install
Start command: node server.js
```

5. (Optional) You can import the `render.yaml` file in the repo to prefill service settings.

Alternatives: Render runs the Express app unchanged. If you prefer serverless functions (Vercel/Netlify) I can convert the endpoints into serverless handlers instead.

### Deploying to Netlify (static site + serverless API)

This repo already contains a Netlify function that exposes the same `/api/*` endpoints
using the mock generator: see `netlify/functions/api.js` and `netlify.toml`.

Steps:

1. Push this repo to GitHub.
2. In Netlify, choose "New site from Git" and connect your GitHub repo.
3. For build settings, set `Publish directory` to `public` and `Functions directory` to `netlify/functions`.
  - No build command is necessary unless you add one.
4. Deploy the site. Your static pages will be served from the site root, and the API will be available at:

```
GET https://<your-site>.netlify.app/api/vendors
POST https://<your-site>.netlify.app/api/<vendor>/login
GET  https://<your-site>.netlify.app/api/<vendor>/quotes
GET  https://<your-site>.netlify.app/api/<vendor>/schema-sample
```

Notes:
- The Netlify function keeps in-memory datasets and sessions for warm instances — this is fine for POC but not durable.
- If you want the Express app unchanged (no serverless conversion), use Render/Railway instead.
