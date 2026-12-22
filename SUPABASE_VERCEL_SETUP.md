# GitHub + Vercel + Supabase Setup Guide

Your project is ready to push to GitHub, deploy on Vercel, and connect to your Supabase database.

## 1. Push to GitHub
Use the **GitHub** button in AI Studio chat to push/sync this repository to your GitHub account.

## 2. Configure Supabase Database
1. Open your **Supabase Dashboard → SQL Editor**.
2. Paste and run the contents of `supabase/schema.sql`.
   - This creates:
     - `public.workspace_settings` (global **Nama Perusahaan**, **Daftar Sales**, **Link Folder Synology**)
     - `public.user_profiles` (profiles & roles, with Row Level Security)
     - `public.account_dashboard_data` (projects, reminders, running texts, holidays, with Row Level Security)
3. After signing up with your Admin email (`d4swork@gmail.com`) via Supabase Auth, promote it once in the SQL Editor:
   ```sql
   update public.user_profiles
   set role = 'admin'
   where lower(email) = 'd4swork@gmail.com';
   ```

## 3. Set Vercel Environment Variables
Vercel's Supabase integration automatically adds variables like `SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL`. Because this app uses **Vite**, add these two Environment Variables in **Vercel → Project → Settings → Environment Variables**:

- `VITE_SUPABASE_URL` = your Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` = your Supabase **anon / public** key

> **Security note:** Never put `SUPABASE_SERVICE_ROLE_KEY` into any `VITE_*` variable.

## 4. Deploy / Redeploy on Vercel
1. `vercel.json` is already configured for Vite (`npm run build`, output `dist`, SPA rewrites).
2. Trigger a **Redeploy** in Vercel after saving the environment variables.
3. Also set your deployed Vercel URL in **Supabase Dashboard → Authentication → URL Configuration → Site URL** so email confirmation and password reset links redirect back to your app.

> **Current behavior:** As soon as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app automatically switches to **live Supabase Auth & PostgreSQL storage** (and falls back cleanly to browser `localStorage` when running locally without those env vars).

