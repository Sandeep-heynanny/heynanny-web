# HeyNanny Cloud Functions: Cashfree payments → Google Sheets

Every successful Cashfree payment is added as one row to the **Payments** tab of a Google Sheet. That includes payments made through website bookings and payments made through payment links sent by hand.

```
Cashfree ──webhook──▶ cashfreeWebhook ──▶ Firestore cashfreePayments/{cf_payment_id}
                      (checks signature,     sheet_sync_status: PENDING
                       replies 200 once
                       the payment is saved)        │
                                                    ▼
                         retryPaymentSheetSync (every 3 h)  ──▶ Google Sheet "Payments"
```

The website's own webhook (`/api/payments/webhook`, sent as each order's `notify_url`) is unchanged and still confirms bookings. These functions only report payments.

## Files

| File | What it does |
| --- | --- |
| `src/index.ts` | The two functions, plus their secrets and parameters |
| `src/cashfree/signature.ts` | Signature check: `base64(HMAC-SHA256(timestamp + rawBody, secret))`, compared in constant time |
| `src/cashfree/webhook-payload.ts` | Validates the payload and extracts the payment, customer and booking ID |
| `src/payments/webhook-handler.ts` | Verify → validate → store → reply |
| `src/payments/model.ts` | Record shape and the rules for duplicate events, claiming and retries |
| `src/payments/firestore-store.ts` | Firestore transactions for all of the above |
| `src/sheets/sheets-service.ts` | Google Sheets client: finds a payment ID, appends a row, creates the tab and header row if missing |
| `src/sync/sync-payment.ts` | Sends each payment to the sheet exactly once, and retries failures |
| `src/cashfree/refund-payload.ts`, `src/refunds/` | Refund webhooks → `cashfreeRefunds` |
| `src/servicing/` | Payment → servicing case |
| `test/` | 46 unit tests (`npm test`) |

## Refunds

`cashfreeWebhook` also records refunds. Tick **Refund** (and **Auto Refund**, if listed) on the same webhook endpoint in the Cashfree dashboard (Developers → Webhooks), and every `REFUND_STATUS_WEBHOOK` / `AUTO_REFUND_STATUS_WEBHOOK` is saved to Firestore `cashfreeRefunds/{cf_refund_id}` (sandbox: `sandbox_<id>`). It's idempotent, and a final status (SUCCESS / CANCELLED) is never downgraded by a late PENDING. Refunds aren't sent to the Google Sheet. The ops dashboard (Payments → Refunds) shows them and can import earlier ones from the Cashfree API.

## Servicing cases

`linkPaymentsToServicing` (every 3 hours) gives each successful live payment received after `SERVICING_START` (param, default `2026-11-18T00:00:00+05:30`; set it in `functions/.env`) a servicing case in `servicing/{caseId}`: added to the customer's open case (same phone, not cancelled) or a new case, with the matching enquiry linked and marked converted. The payment records `servicing_case_id`. Payments without a usable phone are marked and skipped (add them by hand in ops). The ops dashboard (Servicing) runs the rest.

## How duplicates are prevented

- **Webhook retries and simultaneous deliveries.** Each payment's Firestore document ID is Cashfree's `cf_payment_id`, and it is written in a transaction. A repeat delivery returns `duplicate` and changes nothing. A late "failed" event never overwrites a success.
- **Sheet rows.** Firestore and Google Sheets can't be updated in a single transaction, so three safeguards work together:
  1. **One worker at a time.** A worker claims a payment by setting it to `SYNCING` with a 5-minute lease, in a transaction. Only one worker can hold the claim.
  2. **Check before adding.** Before appending, the worker searches column A for the payment ID. If an earlier attempt added the row but crashed before saving `SYNCED`, the retry finds that row and marks the payment `SYNCED` without adding another.
  3. **SYNCED only after confirmation.** A payment is marked `SYNCED` only after Google confirms exactly one row was appended.
- **Timing.** A job runs every 3 hours (Sandeep, 2026-11-19; was every 2 minutes), so a new payment reaches the sheet within about 3 hours. Up to 400 payments per run. (An instant Firestore trigger was tried, but the database is in the US multi-region `nam5` and Cloud Run could not start in us-central1 for this project.)
- **Retries.** Failed attempts are retried after 1, 2, 4, 8, 16, 32 and then 60 minutes. After 10 attempts the status becomes `FAILED`.

`sheet_sync_status` values: `PENDING`, `SYNCING`, `SYNCED`, `RETRY`, `FAILED`, and `NOT_REQUIRED` (failed or abandoned payments, which are stored but never added to the sheet).

Sandbox (test) payments are stored as `sandbox_<id>` and go to a separate **Test Payments** tab, so they never mix with real ones.

---

## One-time setup

All commands run from the repo root (`~/Projects/hey-nanny`). The Firebase CLI must be signed in to `hey-nanny-web`.

### 1. Turn on the Google Sheets API
```bash
gcloud services enable sheets.googleapis.com --project hey-nanny-web
```
Or open [console.cloud.google.com/apis/library/sheets.googleapis.com?project=hey-nanny-web](https://console.cloud.google.com/apis/library/sheets.googleapis.com?project=hey-nanny-web) and click **Enable**. `firebase deploy` turns on the other APIs it needs (Cloud Functions, Cloud Run, Eventarc, Cloud Scheduler) by itself.

### 2. Share the spreadsheet with the functions' service account
The functions run as the project's default compute service account and sign in with Application Default Credentials. There are no key files.

1. Open your spreadsheet, click **Share**, and add
   **`721087730968-compute@developer.gserviceaccount.com`** as an **Editor**.
2. Untick "Notify people" (it's a robot account).

To check the exact address: Google Cloud console → IAM & Admin → Service Accounts → "Default compute service account".

### 3. Set the spreadsheet ID and Firestore region
```bash
cp functions/.env.example functions/.env
```
Then edit `functions/.env`:
- `PAYMENTS_SHEET_ID`: the long ID from the sheet's URL, `docs.google.com/spreadsheets/d/`**`<this part>`**`/edit`
- `PAYMENTS_SHEET_NAME`: `Payments` (created with a header row if it's missing)

`functions/.env` is git-ignored. It holds no secrets.

### 4. Secrets
`CASHFREE_CLIENT_SECRET` already exists in Secret Manager, because the website uses it. The functions read the same secret, so there's nothing to copy.

Add the **sandbox** secret key once. Get it from the Cashfree **test** dashboard → Developers → API Keys:
```bash
firebase functions:secrets:set CASHFREE_SANDBOX_CLIENT_SECRET
```
On the first deploy, the CLI gives the functions access to both secrets. If it asks, answer yes.

### 5. Deploy
```bash
cd functions && npm install && npm test && cd ..
firebase deploy --only functions:payments,firestore:rules
```
The deploy prints the webhook URL. It should be
`https://asia-south1-hey-nanny-web.cloudfunctions.net/cashfreeWebhook`
(Cloud Run also gives it a `…run.app` address, and either one works).

`firebase deploy --only functions` deploys only this codebase. The website keeps deploying with `firebase deploy --only apphosting`.

### 6. Register the webhook in Cashfree
Do this in the **production** dashboard, then again in the **test** dashboard:

1. Payment Gateway → **Developers → Webhooks → Add Webhook Endpoint**.
2. **Endpoint URL:** the URL from step 5.
3. **Webhook Version:** `2025-01-01` (or the latest offered).
4. Click **Test**. It should succeed.
5. **Policy:** Exponential, 10 retries.
6. Leave the existing "notify_url" entry alone. That's the website's booking confirmation.

The **Test** button sends a sample success payment. Because it's correctly signed, it's stored like a real one, gets a row, and shows the sample payment ID. Delete that row and its `cashfreePayments` document afterwards.

---

## Testing with Cashfree sandbox
1. In the Cashfree **test** dashboard, create a payment link for ₹1 (Payment Links → Create).
2. Pay it with UPI ID **`testsuccess@gocash`**.
3. Within about 2 minutes:
   - Firestore → `cashfreePayments` → `sandbox_<payment id>` should show `sheet_sync_status: SYNCED`.
   - The sheet's **Test Payments** tab has the row.
4. Pay another link with **`testfailure@gocash`**. It's stored with `payment_status: FAILED` and `NOT_REQUIRED`, and no row is added.
5. Logs: `firebase functions:log --only cashfreeWebhook,retryPaymentSheetSync`

Unit tests: `cd functions && npm test`.

## Day-to-day
- **Rows that never synced:** in Firestore, filter `cashfreePayments` by `sheet_sync_status == FAILED`. `sheet_sync_error` gives the reason, usually that the sheet isn't shared with the service account or the sheet ID is wrong. To retry one, set its `sheet_sync_status` to `PENDING`.
- **Don't change column A** (Payment ID) or rename the tab without updating `PAYMENTS_SHEET_NAME`. The duplicate check relies on both.
- **Data access:** only ops staff can read `cashfreePayments` (Firestore rules). Nobody can write to it from a browser. Logs contain payment and order IDs only, never customer details.


## Backup sheet: enquiries, servicing, nannies (`backupToSheet`)

Every 3 hours `backupToSheet` copies Firestore `leads`, `servicing` and `nannies`
into a separate Google Sheet, one tab each (**Enquiries**, **Servicing**, **Nannies**),
plus a **Backup status** tab showing each tab's rows, last successful backup and last result.
If Firebase or the ops dashboard is down, the team works from this sheet (File → Download → Excel).

- Each run rewrites the tab in place, then clears leftover rows, so the sheet is never empty mid-run.
- Safety: if a collection suddenly has fewer than half the records of the last backup (and the
  last backup had 10+), that tab is left as it was and the status tab says SKIPPED. After deleting
  many records on purpose, deploy once with `BACKUP_ALLOW_SHRINK=true`, then set it back to false.
- One tab failing doesn't stop the others. Older copies: File → Version history in the sheet.
- Nanny documents are listed as uploaded Yes/No only (no file paths). Photos are links.
- Columns are defined in `src/backup/tables.ts` (labels match the ops dashboard).

Setup:
1. Create an empty Google Sheet and share it as **Editor** with
   `721087730968-compute@developer.gserviceaccount.com`. Share it with admins only: it has nanny data.
2. Add `BACKUP_SHEET_ID=<the ID from the sheet URL>` to `functions/.env.hey-nanny-web`.
3. `firebase deploy --only functions:payments:backupToSheet`
4. To run it now: Google Cloud console → Cloud Scheduler → the `backupToSheet` job → Force run.

Cost: every run reads all three collections (8 runs a day).
