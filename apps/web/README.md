# web

Next.js app: the public intake forms (linked from Gen2X.com) and the Match.Bio admin dashboard.

```bash
cp .example.env .env.local   # fill in values
npm install
npm run dev                  # http://localhost:3000 (backend must run on :4000)
```

The admin home prototype is at http://localhost:3000/admin. It uses sample data, so it does not need `.env.local` or the backend.

## Form links

- `?src=<tag>` on any form URL records where the lead came from, e.g. `/work-with-us?src=bio2026` for a conference QR code.
- `?t=<detail_token>` on `/work-with-us/project-details` or `/partner-with-us` is a follow-up link. It skips the contact fields and saves onto the lead's existing row instead of creating a new one. Copy the token from the `detail_token` column.
