This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Google setup

Divina reads your real Gmail + Calendar through your own Google Cloud OAuth client.

1. Go to <https://console.cloud.google.com/> and create a project (e.g. "Divina").
2. **APIs & Services → Library**: enable the **Gmail API** and **Google Calendar API**.
3. **APIs & Services → OAuth consent screen** (Google Auth Platform): choose **External**, fill in app name and your email, and add these scopes: `gmail.modify`, `gmail.send`, `calendar.events`, `calendar.readonly`, `openid`, `email`.
4. Under **Test users**, add the Google account you will connect. While the app is in "Testing" only listed test users can sign in (refresh tokens for Testing apps expire after 7 days; reconnect if calls start failing).
5. **Credentials → Create credentials → OAuth client ID**, type **Web application**. Add the authorized redirect URI exactly: `http://localhost:3000/api/auth/google/callback`.
6. `cp .env.example .env.local` and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the client you just created, then restart `npm run dev`.
7. Open <http://localhost:3000/api/auth/google> (or use the Connect button in the app), approve consent (click through "Google hasn't verified this app" → Continue). Tokens are stored locally in `.data/state.json`.

Disconnect with `POST /api/auth/google/disconnect` (revokes the token and clears local credentials).
