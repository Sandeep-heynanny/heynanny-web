# HeyNanny Cloud Functions: Meta lead ads → ops dashboard

Leads from Facebook / Instagram **Instant Forms** (lead ads) appear in the ops dashboard (`ops.heynanny.in`) next to website enquiries, usually within seconds.

```
Lead form submitted ──webhook (IDs only)──▶ metaLeadsWebhook ──Graph API──▶ full answers + campaign/ad/form
                                             (checks X-Hub-Signature-256)        │
                                                                                 ▼
                                                     Firestore leads/meta_<leadId>  ──▶ ops dashboard (live)
sweepMetaLeads (every 15 min) ── lists the Page's forms, saves any lead from the last 48 h that's missing
```

- Each lead is saved once: the document ID is `meta_<leadId>` and it is only ever *created*, never overwritten, so webhook retries and the sweep can't duplicate it or undo ops edits.
- Saved in the same shape as a website enquiry (`channel: "meta_lead_ad"`, `status: "new"`), so status tabs, notes, assign, CSV and the new-lead pop-up all work. `leadSource` is `meta_facebook`, `meta_instagram`, `meta_organic`, etc.
- Name, phone (normalised to 10 digits), email, area, type of care and "when" are matched from the form questions by keyword. **Every** question and answer is also kept under `meta.answers` and shown in the dashboard, so nothing is lost whatever the form asks.
- Firestore rules don't change: functions write with admin access.
- Separate codebase (`leads`) from `payments`, so payment deploys never depend on Meta setup.

| File | What it does |
| --- | --- |
| `src/index.ts` | The two functions, secrets and parameters |
| `src/meta/webhook-handler.ts` | Subscription check (GET), signature check, save each lead (POST) |
| `src/meta/graph.ts` | Graph API client (token in header, `appsecret_proof`) |
| `src/meta/model.ts` | Meta lead → `leads/{id}` document |
| `src/meta/ingest.ts` | Idempotent save, plus the sweep |
| `test/` | Unit tests (`npm test`) |

---

## One-time setup

### 1. Meta app
1. [developers.facebook.com/apps](https://developers.facebook.com/apps) → **Create app** → use case **Other** → type **Business** → connect it to the HeyNanny business portfolio (the one that owns the Page and ad account).
2. **App settings → Basic**: add Privacy Policy URL `https://heynanny.in/privacy-policy`, category, app icon. Copy the **App secret**.
3. Add the **Webhooks** product.

### 2. A token that doesn't expire (System User)
1. [business.facebook.com/settings](https://business.facebook.com/settings) → **Users → System users → Add** → name `heynanny-leads`, role **Admin**.
2. **Assign assets**: the HeyNanny **Page** (full control) and the **app** (full control).
3. **Generate new token** → choose the app → expiry **Never** → permissions:
   `leads_retrieval`, `pages_manage_metadata`, `pages_show_list`, `pages_read_engagement`, `pages_manage_ads`, `ads_read`, `business_management`.
4. Turn it into a **Page** token (also never expires):
   ```bash
   curl "https://graph.facebook.com/v26.0/<PAGE_ID>?fields=access_token&access_token=<SYSTEM_USER_TOKEN>"
   ```
   The `access_token` in the reply is your `META_PAGE_ACCESS_TOKEN`.
5. **Integrations → Leads access** (Business settings): if access is restricted, give the `heynanny-leads` system user / the app access to the Page's leads.

### 3. Secrets and parameters
From `~/Projects/hey-nanny`:
```bash
firebase functions:secrets:set META_APP_SECRET          # App settings → Basic → App secret
firebase functions:secrets:set META_PAGE_ACCESS_TOKEN   # the Page token from step 2.4
firebase functions:secrets:set META_VERIFY_TOKEN        # any long random string you make up, e.g. openssl rand -hex 24
cp functions-leads/.env.example functions-leads/.env    # then set META_PAGE_ID
```

### 4. Deploy
```bash
cd functions-leads && npm install && npm test && cd ..
firebase deploy --only functions:leads
```
Note the `metaLeadsWebhook` URL it prints (asia-south1).

### 5. Connect the webhook
1. App dashboard → **Webhooks** → object **Page** → **Subscribe to this object**:
   - Callback URL: the `metaLeadsWebhook` URL
   - Verify token: the same `META_VERIFY_TOKEN`
   → **Verify and save**, then **Subscribe** to the **`leadgen`** field.
2. Subscribe the Page to the app:
   ```bash
   curl -X POST "https://graph.facebook.com/v26.0/<PAGE_ID>/subscribed_apps?subscribed_fields=leadgen&access_token=<PAGE_ACCESS_TOKEN>"
   # → {"success":true}
   ```
3. Switch the app to **Live** (top of the app dashboard). In Development mode Meta only sends webhooks for people with a role on the app.

### 6. Test
[Lead Ads Testing Tool](https://developers.facebook.com/tools/lead-ads-testing) → pick the Page and form → **Create lead**. It should appear in the dashboard within seconds (**Track status** in the tool shows the webhook delivery). Delete the test lead from the dashboard afterwards (admin only).

If the test shows the webhook wasn't delivered, check `firebase functions:log` and that the app is Live. If Meta asks for **Advanced access** for `leads_retrieval` / `pages_manage_metadata`, request it under **App review → Permissions and features**. Until then the 15-minute sweep still picks leads up, because it reads them with the token directly.

## Maintenance
- `META_GRAPH_VERSION` (default `v26.0`, in `.env`): bump it roughly once a year; Graph versions last about two years.
- If the Page token is revoked (e.g. the system user is removed), the function logs `Graph API 400/190` errors. Generate a new one and run `firebase functions:secrets:set META_PAGE_ACCESS_TOKEN`, then redeploy.
