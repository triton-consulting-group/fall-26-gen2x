# Email setup (Resend)

Intro emails are sent from the backend with [Resend](https://resend.com). Emails must come from a domain Gen2X owns and has verified in Resend.

## 1. Verify the sending domain (needs GoDaddy access)

1. In the Resend dashboard, go to **Domains → Add domain**. Using a subdomain such as `mail.gen2x.com` (instead of `gen2x.com` itself) keeps sending separate from Gen2X's normal email.
2. Resend shows a set of DNS records (TXT and MX) for that domain.
3. In GoDaddy, open the DNS settings for `gen2x.com` and add each record exactly as Resend shows it.
4. Back in Resend, click **Verify**. DNS changes can take a while to show up.

## 2. Configure the backend

In `apps/backend/.env` (never commit this file):

```
RESEND_API_KEY=re_...                       # Resend → API Keys
EMAIL_FROM=Gen2X <intros@mail.gen2x.com>    # an address on the verified domain
EMAIL_REPLY_TO=                             # optional: inbox that should get replies
```

Add the same values to the backend's host environment. `RESEND_API_KEY` stays server-side only.

## 3. Send a test email

```
cd apps/backend
npm run email:test -- you@example.com
```

It prints the Resend email id on success, or Resend's error (for example, an unverified domain).

## How intro emails are sent

`sendIntroEmail()` in `src/services/intro-email.ts` sends one email to both the client and the partner, so they can reply-all to each other. The body is plain text (usually the drafted intro, edited by an admin) and is also sent as simple HTML. Passing the `introductionId` means the same introduction can't be sent twice.
