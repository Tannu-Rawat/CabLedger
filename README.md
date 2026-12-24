# CabLedger 🚕
### Smart Cab Billing & Management System

CabLedger is a modern, mobile-first cab billing and management application designed to simplify trip billing, invoice generation, and business record management.

## ✨ Features

- **Dashboard:** View billing and business summaries.
- **Digital Invoices:** Generate professional invoice images.
- **Bill Management:** Create, view, search, and track bills.
- **Vehicle Management:** Maintain saved vehicle details.
- **Payment Tracking:** Track amounts received and outstanding balances.
- **Business Settings:** Configure business information and default rates.
- **Automatic Bill Numbering:** Generate sequential invoice numbers.
- **Cloud Database:** Store and synchronize records using Firebase.
- **Mobile-Friendly:** Responsive interface with PWA support.

## 🛠️ Tech Stack

- React
- TypeScript
- Vite
- Firebase Authentication
- Cloud Firestore
- CSS
- Progressive Web App (PWA)

## 🚀 Getting Started

### Prerequisites
- Node.js
- npm

### Installation

```bash
git clone https://github.com/Tannu-Rawat/vikram-easy-cabs.git
cd vikram-easy-cabs
npm install
```

### Environment Setup

Create a `.env` file in the project root and add your Firebase web application configuration:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Run Locally

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

## 🔐 Security

- Firebase Authentication for owner access.
- Firestore security rules for authorized access.
- Environment variables for Firebase configuration.

## 📱 Application

Designed for convenient use on desktop and mobile devices.

## 👩‍💻 Author

**Tannu Rawat**

---

*Built to make everyday cab billing simpler and more efficient.*

