# web

Next.js app: the public intake forms (linked from Gen2X.com) and the Match.Bio admin dashboard.

```bash
cp .example.env .env.local   # fill in values
npm install
npm run dev                  # http://localhost:3000 (backend must run on :4000)
```

The admin home prototype is at http://localhost:3000/admin. It uses sample data, so it does not need `.env.local` or the backend.
