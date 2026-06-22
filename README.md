
  # apsan's (Community)

  This is a code bundle for apsan's (Community). The original project is available at https://www.figma.com/design/fgxVmIVqIVSyz1nxFXtwj4/apsan-s--Community-.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.

  ## API and database

  Create a Postgres database, then copy `.env.example` to `.env` and update `DATABASE_URL` if needed.

  Run `npm run db:setup` to create and seed the database tables.

  Run `npm run dev:api` to start the Express API on port 3001, then run `npm run dev` for the Vite client.
  
