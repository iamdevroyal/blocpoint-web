# BlocPoint Web PWA

[![Vue.js](https://img.shields.io/badge/Vue.js-3.5+-4fc08d?style=for-the-badge&logo=vue.js&logoColor=white)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-7.0+-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0+-38bdf8?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PWA](https://img.shields.io/badge/PWA-Ready-020617?style=for-the-badge&logo=progressive-web-apps&logoColor=white)](https://web.dev/progressive-web-apps/)

> **Mobile-first Progressive Web App (PWA) serving as the primary interface for BlocPoint agents across Nigeria.**

---

## 📱 Project Overview

**BlocPoint Web** is the user-facing frontend for the BlocPoint platform. Integrated with the serverless Cloudflare Workers Hono API (`workers-api`), it facilitates onboarding, instant bank transfers, double-entry wallet management, digital assets, and automated tax reporting.

As a **PWA (Progressive Web App)**, it offers an app-store-like native installation experience directly from the web browser, providing optimized network utilization, offline shells, and push notifications to accommodate unstable mobile networks.

---

## 🎨 Tech Stack

The application is engineered for maximum performance, minimal bundle size, and high interactivity using modern web standards:

| Layer | Technology | Version | Description / Purpose |
|---|---|---|---|
| **Core Framework** | **Vue.js** (SFCs, `<script setup>`) | `^3.5.25` | Modern reactivity, composition API |
| **Bundler & Dev Server** | **Vite** | `^7.3.1` | Instant hot module replacement (HMR), optimized builds |
| **State Management** | **Pinia** | `^3.0.4` | Lightweight, modular reactive store management |
| **Client-Side Routing** | **Vue Router** | `^5.0.2` | Clean, guarded navigation mapping |
| **Styling** | **Tailwind CSS** + **PostCSS** | `^4.1.18` | Dynamic utility-first stylesheets |
| **PWA Capabilities** | **Vite PWA Plugin** | `^1.2.0` | Service worker compilation, offline caching |
| **HTTP client** | **Axios** | `^1.13.5` | Orchestrated API integration, interceptor pipelines |
| **Iconography** | **Lucide Vue Next** | `^0.576.0` | Sleek, consistent SVG vectors |
| **Visual Effects** | **Canvas Confetti** | `^1.9.4` | Micro-interactions for successful transactions |

---

## 📐 Architecture & Routing

```mermaid
graph TD
    A[Browser / Mobile PWA Shell] --> B{Router Guards}
    B -->|Requires Auth| C[Authenticated App Area /app/*]
    B -->|Guest Only| D[Auth Area /auth/*]
    B -->|Install Prompt| E[Install Landing /]
    B -->|First Visit| F[Onboarding /onboarding]

    subgraph Pinia Stores
        G[auth.ts]
        H[ui.ts]
        I[wallet.ts]
    end

    C -.->|Uses| G
    C -.->|Uses| I
    D -.->|Uses| G
    E & F -.->|Uses| H

    subgraph API Layer
        J[Axios Client]
        K[Base URL: /api/v1]
    end

    G & I --> J
    J --> K
```

### 🗂️ Project Structure

The project follows a standard, modular directory structure optimized for Vue SPA architectures:

```
blocpoint-web/
├── public/                    # Static assets, branding, and PWA icons
├── src/
│   ├── api/                   # HTTP service files consuming Cloudflare Workers API endpoints
│   │   ├── axios.ts           # Central Axios configuration and interceptors
│   │   ├── authApi.ts         # User authentication client endpoints
│   │   ├── walletApi.ts       # Balance, snapshots, and history client endpoints
│   │   └── transferApi.ts     # Beneficiaries & NIP transfer clients
│   ├── components/            # Reusable UI & Domain-specific components
│   │   ├── ui/                # Base design system inputs, buttons, sheets
│   │   ├── auth/              # Custom OTP input inputs and PIN pads
│   │   ├── wallet/            # Balance Cards and Transaction items
│   │   └── layout/            # MobileShell and top/bottom navigation bars
│   ├── router/
│   │   └── index.ts           # Route tree definitions and navigation guards
│   ├── stores/                # Global state stores (Pinia)
│   │   ├── auth.js            # Bearer token preservation, session logic
│   │   └── ui.ts              # Loading overlays, notifications, install status
│   ├── views/                 # Top-level Page Components
│   │   ├── landing/           # Install check and redirection page
│   │   ├── onboarding/        # Multi-slide introduction carousel
│   │   ├── auth/              # Login, Registration, OTP verification, and PIN configuration
│   │   └── app/               # Authenticated Dashboard, Wallet, Transfers, and Tax modules
│   ├── App.vue                # Top-level application shell
│   └── main.js                # App bootstrapping and plugins registration
├── vite.config.js             # PWA setup, PostCSS styling, and build setup
└── package.json               # Package declarations and dependencies
```

---

## 🔐 Client-Side Routing and Security

Route navigation security is enforced globally using a Vue Router guard within [router/index.js](src/router/index.js):

*   **Public Access**: `/` (Install check), `/onboarding` (Walkthrough slides), `/auth/*` (Login, Register, OTP Verify, Setup PIN).
*   **Guarded Access**: `/app/*` (Dashboard, Wallet, Transfers, Tax, Profile). Tapping into these routes checks the `auth` store. If `isAuthenticated` is `false`, the user is redirected to `/auth/login` while preserving the desired redirect path.

### 🛡️ Axios Interceptor Pipeline

All backend communication routed through Axios is dynamically appended with mandatory headers required by the Cloudflare Workers API:
*   `Authorization: Bearer {token}`: WebCrypto token validation
*   `X-Correlation-Id`: client-generated UUID for tracing logs across databases
*   `Idempotency-Key`: auto-generated UUID for safety against payment double-submits
*   `X-Device-Id`: fingerprint of the browser client environment

---

## ⚡ PWA & Caching Strategy

The Progressive Web App operates via the Vite PWA Plugin config in `vite.config.js`:
*   **Auto-Update**: Automatically installs updated service workers when new releases are pushed.
*   **Static Pre-caching**: Local files (index.html, JS, CSS, fonts, SVG icons) are saved locally for offline loads.
*   **Runtime API Caching**: Safe `NetworkFirst` policy with a 5-second timeout for `/api/v1/` endpoints to display cached wallet data if the network suddenly drops mid-request.

---

## 🚀 Setup & Installation

### Prerequisites
*   **Node.js** v20+
*   **npm** v10+

### Installation
Clone the workspace and navigate to the web folder:
```bash
cd blocpoint-web
npm install
```

### Environment Configuration
Create a `.env` file in the root of the folder:
```env
VITE_API_BASE_URL=http://127.0.0.1:8787/api/v1
```

### Commands

| Command | Action |
|---|---|
| `npm run dev` | Starts local development server (typically `http://localhost:5173`) |
| `npm run build` | Builds the application for production inside `dist/` |
| `npm run preview` | Runs the compiled output in the browser to audit PWA assets |

---

> **BlocPoint Web PWA** is deployed on Cloudflare Pages and connects to the Cloudflare Workers Hono API (`wrangler dev` locally).
