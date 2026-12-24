# Vikram Easy Cabs – Mobile Billing Management System

A mobile-first Progressive Web App (PWA) designed for Android smartphones (optimized for ~360–400 CSS px viewports such as the Samsung Galaxy M17) to create professional taxi invoices, generate high-resolution PNG/JPG images, download them, and share directly on WhatsApp.

## Features

- **Owner-only login**: Firebase Authentication (Email/Password, persistent session, no public sign-up). Falls back cleanly to a salted **Local Device Mode** until Firebase environment variables are added.
- **Dashboard**: Live totals (total bills, total billed, this month, today, pending balance), recent bills, and clean empty states.
- **Create / Edit Bill**:
  - **Auto bill numbering** with transaction-safe sequential Firestore counter — **editable per bill** via the inline "Change for this bill" button.
  - **Default ₹13/km rate** from Business Settings — **editable per bill** with quick reset.
  - **Saved vehicles** as tap-to-fill chips — **fully editable per bill**, with optional "Save this vehicle for future bills".
  - Auto/manual kilometre calculation (never allows negative distance).
  - Live fare calculation (travel, driver allowance, toll, parking, state tax, other, discount).
  - Automatic Indian currency amount-in-words (Thousands, Lakhs, Crores, Paise).
  - Payment status (`Paid`, `Partially Paid`, `Unpaid`), mode, received amount, and balance due.
  - Automatic draft autosave so unsaved form data survives network drops.
- **Crisp Digital Invoice & WhatsApp Sharing**:
  - Dedicated 540px invoice template captured at **2.5× resolution** via `html-to-image` (PNG or JPG, zero PDFs).
  - File naming: `VEC_BILL_058_2026-12-21.png`.
  - Native Android Web Share API (`files`) with honest download + WhatsApp prefilled link fallback.
- **Bill History & Audit Trail**: Search, payment status chips, date range filter, pagination, edit, soft-cancel (never reuses issued numbers), draft delete, and append-only audit log.
- **PWA Support**: Web manifest, app icons, standalone display mode, offline service worker shell.

## Local Development

```bash
npm install
npm run dev
```

## Connecting Firebase (Production)

1. Create a Firebase project and enable **Email/Password Authentication** and **Cloud Firestore**.
2. Create your owner account inside **Firebase Console → Authentication → Users**.
3. Create an allowlist document at `owners/<OWNER_UID>` (empty object or `{ "role": "owner" }`) so `firestore.rules` permits access only to authorised owner UID(s).
4. Copy `.env.example` to `.env` and fill in your Firebase web app config values (`VITE_FIREBASE_*`).
5. Deploy rules, indexes, and hosting:

```bash
npm run build
npx firebase deploy --only firestore:rules,firestore:indexes,hosting
```
