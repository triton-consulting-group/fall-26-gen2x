# Sending intros from the Gen2X Gmail inbox

The admin dashboard drafts intro emails in, and sends them from, Gen2X's own Gmail inbox. The emails come from Gen2X's address, show up in its Sent folder, and replies go back there. This is separate from system email (form confirmations).

Match.Bio asks Google for one Gmail permission, `gmail.compose`: create, update and send drafts. It can't read the inbox.

## 1. Create the Google OAuth client (needs the Gen2X Google account)

1. Go to the [Google Cloud console](https://console.cloud.google.com/). Create a project, for example "Match.Bio".
2. **APIs & Services → Library**: turn on the **Gmail API**.
3. **APIs & Services → OAuth consent screen**:
   - **User type: Internal** if Gen2X uses Google Workspace. Then only Gen2X accounts can connect, Google doesn't need to review the app, and the connection doesn't expire.
   - If it's a personal Gmail account, choose **External** and add the Gen2X address under **Test users**. In testing mode, Google ends the connection after 7 days, so an admin has to reconnect weekly until the app is verified.
   - Scopes: add `openid`, `email` and `https://www.googleapis.com/auth/gmail.compose`.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Authorized redirect URIs: `http://localhost:3000/admin/settings/gmail/callback`, plus the deployed admin URL with the same path, for example `https://app.example.com/admin/settings/gmail/callback`.
5. Copy the **Client ID** and **Client secret**.

## 2. Configure the web app

In `apps/web/.env.local` (never commit it) and the host's environment:

```
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
# 32+ random characters. Encrypts the stored Gmail token. Generate with: openssl rand -base64 48
EMAIL_TOKEN_SECRET=...
# Optional: only if the app runs behind a proxy that changes its address.
GOOGLE_REDIRECT_URI=
```

Changing `EMAIL_TOKEN_SECRET` later disconnects the inbox, and an admin has to connect it again.

Apply the migration `supabase/migrations/20261201130000_gmail_intro_sending.sql`. It adds the `email_connections` table and three columns on `introductions`.

## 3. Connect the inbox

1. Open **Settings** in the admin dashboard and click **Connect Gmail**.
2. Sign in with the Gen2X Google account and allow access.
3. Settings shows "Connected" with the address.

## 4. Send an intro

On **Intros**, each intro has:

- **Create Gmail draft**: puts the email in the Gen2X inbox's Drafts, addressed to both contacts. Edit it here and click again to update the same draft.
- **Send from Gmail**: asks for confirmation, then sends from the Gen2X inbox and records the date and the sent text.
- **Mark as sent**: only records an intro that was sent some other way.

To stop the dashboard sending email, click **Disconnect** in Settings. This deletes the stored token and asks Google to revoke it.
