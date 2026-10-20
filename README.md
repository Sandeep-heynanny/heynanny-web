# Hey Nanny

Map-first, single-page nanny booking site. The landing page is the app: map hero → services → trust & safety → how it works → testimonials → FAQ → booking drawer.

**Status: Phase 2 (Firebase).** Firebase Auth (email/password + Google), Firestore user profiles, pending-booking persistence and Analytics are wired up. Still mocked and marked `DEMO` / `TODO`: payment (`lib/demo-payment.ts`, Razorpay is Phase 3), nanny data and count (`config/nannies.ts`, `providers/DiscoveryProvider.tsx`).

## Firebase setup

1. `.env.local` holds the `NEXT_PUBLIC_FIREBASE_*` web config (see `.env.example`). Restart `npm run dev` after changing it.
2. In the Firebase console → **Authentication → Sign-in method**, enable **Email/Password** and **Google**.
3. **Authentication → Settings → Authorized domains**: `localhost` is there by default; add your production domain before launch.
4. **Firestore Database**: create the database (production mode), then deploy the rules in this repo:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules
   ```
   (`.firebaserc` already points at `hey-nanny-web`.)

Data model: `users/{uid}` (role fixed to `customer` on create) and `bookings/{id}` (created by the customer as `pending`; only the server may mark it paid/confirmed). Code lives in `src/lib/firebase/`.

## Analytics (Google Analytics via Firebase)

Code: `src/lib/analytics.ts`. No personal data (names, phones, emails, addresses) is ever sent.

**Lead links:** add `?lead=<channel>` to any link you share, e.g. `https://<site>/?lead=instagram` or `?lead=whatsapp_hsr`. It's remembered on the device for 30 days, attached to every event as `lead_source`, set as a user property, and saved on bookings (`bookings.leadSource`). `utm_source` works as a fallback.

**Events (funnel order):** `lead_landing` → `view_plans` → `select_plan` → `begin_booking` → `form_progress` (schedule, child, contact, address) → `begin_checkout` → `add_payment_info` → `demo_purchase` (becomes `purchase` when `DEMO_PAYMENTS` is false) / `payment_failed`. `booking_abandoned` fires when the booking drawer is closed or the page is left before confirmation (with `last_step` and `furthest_section`).

**One-time GA setup** (Admin → Custom definitions → Create custom dimension, scope Event): `lead_source`, `source`, `service_id`, `plan_id`, `care_type`, `section`, `last_step`, `furthest_section`, `exit`. Also add `lead_source` as a **User**-scoped dimension. Set Admin → Data retention to 14 months.

**Testing:** open the site with `?ga_debug=1` and watch Admin → DebugView.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

## Structure

```
public/assets/
  brand/hey-nanny-logo.png     original logo (do not recreate)
  icons/                       footprint.svg, footprint-trail.svg
  services/                    one distinct image per service (on-demand is a placeholder illustration)
  nannies/, testimonials/      illustrated placeholder portraits
  decorations/                 care-play-grow.svg, dotted-trail.svg
src/
  app/                         layout (self-hosted DM Serif Display + Manrope), page, globals.css (design tokens)
  config/                      services (order + prices), nannies + locations, page content (nav, FAQs, …)
  providers/                   AuthProvider (demo), DiscoveryProvider (location + search), BookingProvider (drawer)
  components/
    layout/                    Header, MobileNav, MobileBookBar, Footer, Logo
    hero/                      MapHero, NearbyNannyMap (provider-independent), NannyMarker, NannyPreviewCard,
                               NannyCountCard, LocationSelector, map-geometry (generated)
    services/                  ServicesSection, ServiceCard
    trust/                     TrustStats, SafetySection
    reassurance/               FamilyReassurance
    how-it-works/              HowItWorks
    testimonials/              Testimonials
    faq/                       FAQ, FAQItem (footstep expand control)
    cta/                       FinalCta
    booking/                   BookingDrawer (steps), BookingForm, ServiceSelector, BookingSummary,
                               AuthStep, PaymentStep, BookingSuccess
    ui/                        Button, Drawer (native <dialog>), FormField, Footprints, FootstepLoader, Reveal, SectionHeading
  lib/                         booking-schema (Zod, server-reusable), pricing, format, demo-payment
  lib/firebase/                client (app/auth/firestore/analytics), users, bookings, auth-errors
  hooks/                       useMediaQuery, useElementSize, useActiveSection
```

## Before launch

- Replace placeholder content: on-demand photo, nanny portraits, testimonials, plan prices other than the headline prices, FAQ policy wording, footer links, social URLs.
- Confirm the trust statistics (5K+, 50K+, 4.9★) are accurate.
- Confirm you hold the rights to the service photographs.
