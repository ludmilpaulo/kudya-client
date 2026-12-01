# Social login + biometrics (Kudya customer app)

## Quick start

1. Copy `.env.example` → `.env` and fill OAuth client IDs.
2. On the **backend** (`www_kudya_shop/.env`), set matching secrets (see below).
3. Restart Expo: `npx expo start --clear`
4. Sign in once with email/social, then enable **Face ID / biometrics** when prompted.

## Redirect URIs (per provider)

| Provider | Native redirect | Where it is registered |
|----------|-----------------|------------------------|
| Google | Android: `com.ludmil.kudyaclient:/oauthredirect`; iOS: `com.googleusercontent.apps.<ios-client-prefix>:/oauthredirect` | Android/iOS OAuth client (enable custom URI scheme on Android) |
| Facebook | `fb<APP_ID>://authorize` | Meta app Android/iOS platforms (needs `EXPO_PUBLIC_FACEBOOK_APP_ID` at build time) |
| TikTok | `https://www.appkudya.online/api/auth/social/tiktok/callback/` (API bounces to `kudya://oauth`) | TikTok Login Kit > Web redirect URIs |
| Instagram | `https://www.appkudya.online/api/auth/social/instagram/callback/` (API bounces to `kudya://oauth`) | Meta > Instagram > Instagram Login > OAuth redirect URIs |

Social login needs a dev/production build (`npm run android`), not Expo Go.

---

## Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create OAuth 2.0 Client IDs:
   - **iOS** — bundle id: `com.ludmil.kudyaclient`
   - **Android** — package: `com.ludmil.kudyaclient` + SHA-1 from EAS credentials
   - **Web** — for Expo Go dev; authorized redirect: `https://auth.expo.io/@ludmil/kudya`
3. Copy client IDs to:
   - Mobile: `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID`
   - Backend: `GOOGLE_OAUTH_CLIENT_IDS=ios-id,android-id,web-id`

---

## Meta (Facebook Login)

1. [developers.facebook.com](https://developers.facebook.com/) → Create app → **Consumer** → add **Facebook Login**
2. Settings → Basic → copy **App ID** and **App Secret**
3. Settings → Basic → add Android (package + key hashes) and iOS (bundle ID) platforms
4. Mobile: `EXPO_PUBLIC_FACEBOOK_APP_ID`
5. Backend: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`

---

## Instagram Login (Meta)

Instagram Basic Display was shut down in Dec 2024; Kudya uses **Instagram API with Instagram Login**
(Instagram professional accounts only).

1. Meta app → add **Instagram** → API setup with Instagram login
2. Business login settings → OAuth redirect URI: `https://www.appkudya.online/api/auth/social/instagram/callback/`
3. Backend: `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` (code exchange runs on the API)
4. Mobile: optional `EXPO_PUBLIC_INSTAGRAM_APP_ID` (otherwise read from `/api/auth/social/config/`)

---

## TikTok Login Kit

1. [developers.tiktok.com](https://developers.tiktok.com/) → Manage apps → Create app
2. Add **Login Kit** product
3. Redirect URI: `kudya://oauth`
4. Mobile: `EXPO_PUBLIC_TIKTOK_CLIENT_KEY`
5. Backend: `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET` (token exchange runs on the API, not in the app)

---

## Backend env (`www_kudya_shop`)

```env
GOOGLE_OAUTH_CLIENT_IDS=
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
TIKTOK_CLIENT_KEY=
TIKTOK_CLIENT_SECRET=
INSTAGRAM_APP_ID=
INSTAGRAM_APP_SECRET=
```

Deploy these on Render as environment variables. Run migration if needed:

```bash
python manage.py migrate contas
```

---

## EAS production builds

Set these as EAS Secrets (public client IDs only — never provider secrets):

```
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
EXPO_PUBLIC_FACEBOOK_APP_ID
EXPO_PUBLIC_TIKTOK_CLIENT_KEY
```

Use the Play / EAS production upload-key SHA-1 and SHA-256 in Google Cloud, Meta key hashes, and TikTok Android signatures — not the debug keystore.

Redirect URIs: `kudya://oauth` and `https://sd-kudya.vercel.app/oauth`.

---

## Biometrics (Face ID / fingerprint)

- Uses device **Face ID**, **Touch ID**, or **Android biometrics** via `expo-local-authentication`.
- After first successful login, the app offers to save a **refresh token** in the OS secure keychain (`expo-secure-store`).
- No custom camera face recognition — platform biometrics only (recommended for security).

iOS: `NSFaceIDUsageDescription` is set in `app.config.ts`.

---

## API endpoints

| Endpoint | Purpose |
|----------|---------|
| `POST /api/auth/login/` | Email/username + password |
| `POST /api/auth/social/` | Google / Facebook / TikTok token exchange |
| `POST /api/auth/refresh/` | Refresh JWT (used by biometric login) |
| `POST /customer/signup/` | Email registration (returns JWT) |
