# Paracord Studio

Static Vite React SPA for tracking expenses, sales, inventory, and profit.

## Local Development

```bash
npm install
npm run dev
```

Required environment variables:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

The app uses Supabase Auth email/password sign-in. Create users in Supabase Auth before logging in.

## Build

```bash
npm run build
```

The production frontend is emitted to `dist/`. This folder is deployable to Vercel, Netlify, Cloudflare Pages, or any static host.

## Vercel Deployment

1. Import the repository into Vercel.
2. Set Framework Preset to `Vite`.
3. Set Build Command to `npm run build`.
4. Set Output Directory to `dist`.
5. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` for backend/server-only tasks
6. Deploy.

`vercel.json` includes an SPA rewrite so direct visits to `/expenses`, `/inventory`, `/dealers`, and `/login` load `index.html` correctly.

## Netlify / Static Hosting

Netlify can use:

```bash
Build command: npm run build
Publish directory: dist
```

The `public/_redirects` file is copied into `dist/` during build and enables client-side routing fallback.

## Supabase Security

Apply the Supabase migrations before production use. The latest migration removes anonymous public table/storage policies and requires a signed-in Supabase user for app data and receipt images.
