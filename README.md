# Study Tracker Razorpay Subscription Page

This project contains a standalone HTML subscription page and a Node.js backend. The backend creates a separate Razorpay subscription for each student using the same reusable monthly plan.

## Important before launch

1. A Razorpay API secret was exposed in the chat. Rotate/regenerate the LIVE API key pair in the Razorpay Dashboard before using this project. Do not reuse the exposed secret.
2. Copy `.env.example` to `.env`.
3. Put the NEW Key ID and NEW Key Secret in `.env`. Never put the secret in `public/index.html`.
4. Confirm that `plan_U8QXj2PEbCa9UK` is the correct ₹29/month plan in the same Razorpay account as the new API keys.
5. Confirm that `offer_U8QvQhViC4Dozk` is the correct subscription offer and that its settings produce a ₹1 introductory charge followed by the ₹29 monthly plan charge. The code cannot infer or change the offer's commercial terms. If this offer ID is not valid for API-created subscriptions, remove `RAZORPAY_OFFER_ID` from `.env` and configure a supported offer in Razorpay.
6. The screenshot showed a five-cycle subscription. This project defaults to 120 cycles (up to 10 years) rather than five. Change `SUBSCRIPTION_TOTAL_COUNT` if a different fixed duration is intended. Razorpay subscriptions are not infinite-lifetime plans.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
cp .env.example .env
# Edit .env with your NEW Razorpay credentials
npm start
```

Open `http://localhost:3000`.

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

## Deploy

Deploy the whole project to a Node.js host that supports environment variables and HTTPS (for example, a Node hosting service). Set the same `.env` values in the host's Environment Variables panel. Do not upload `.env` to GitHub or expose it in frontend code.

## What this starter does

- Shows a single shared subscription page.
- Creates one unique Razorpay subscription for each checkout attempt.
- Reuses the configured plan and offer IDs.
- Verifies the Razorpay subscription checkout signature on the server.
- Fetches the subscription from Razorpay after signature verification.
- Keeps the API secret on the server.

## Important production limitation

This is a starter checkout, not a complete student-account entitlement system. It does not include a database, login integration, webhook receiver, cancellation portal, or automatic unlocking of a student's account. Before granting app access, store the verified subscription ID against the authenticated student in your own database and process Razorpay webhooks such as `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, and `subscription.completed`. Never unlock premium access merely because the browser shows a success message.

## Official Razorpay references

- Create Subscription API: https://razorpay.com/docs/api/payments/subscriptions/create-subscription/
- Subscription checkout and signature verification: https://d6xcmfyh68wv8.cloudfront.net/docs/api/payments/subscriptions/
