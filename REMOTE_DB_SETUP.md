# Remote Database Setup (Neon / Supabase)

Follow these steps to connect your Flavoré application to a professional, cloud-hosted PostgreSQL database for free.

## 1. Choose a Provider
We recommend **[Neon](https://neon.tech)** for its speed and professional branching features, but **[Supabase](https://supabase.com)** is also an excellent choice if you prefer a web-based "spreadsheet" view of your data.

## 2. Get Your Connection String
1.  **Sign up** and create a new project named `flavore`.
2.  In the dashboard, find the **Connection String** (URI).
3.  Ensure it starts with `postgres://` or `postgresql://`.
4.  **Important:** Make sure the string includes `sslmode=require` at the end (Neon does this by default).

## 3. Update Your `.env` File
Open the `.env` file in the root of your project and replace the `DATABASE_URL` with your new remote string:

```env
DATABASE_URL=postgres://alex:password@your-host.neon.tech/flavore?sslmode=require
PGSSL=true
```

> **Note:** Set `PGSSL=true` to ensure the Node.js server correctly negotiates the encrypted connection required by cloud providers.

## 4. Initialize the Database
Once your `.env` is updated, run the following command in your terminal to create the tables and add the initial menu items:

```bash
npm run db:setup
```

## 5. Start the Application
You are now ready! Start your servers:

```bash
# Terminal 1: Backend
npm run dev:api

# Terminal 2: Frontend
npm run dev
```

Your data will now persist even if you restart your computer or redeploy the app!
