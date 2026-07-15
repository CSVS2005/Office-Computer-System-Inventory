# Office Computer Inventory System

A frontend React application with a new optional backend API for MySQL.

The app was originally a browser-only demo, but this repository now includes a simple Express backend that can be connected to MySQL/WAMP. The backend exposes the same API endpoints used by the React app.

## Stack

- Frontend: React, Vite, Tailwind CSS
- Backend: Express, MySQL (mysql2)
- Data: Browser `localStorage` demo mode / real MySQL backend
- Auth: Local demo login or real backend login

## Project Structure

```text
client/                 React application
client/src/lib/api.js   Local frontend-only data layer
```

## Quick Start

Install dependencies:

```powershell
npm install
```

Start the backend API:

```powershell
npm run dev:server
```

Start the frontend:

```powershell
npm run dev
```

Open:

```text
http://localhost:4000
```

Default demo accounts:

```text
Username: admin
Password: password

Username: staff
Password: password
```

## Backend Setup

1. Create a MySQL database named `inventory_system` or update `DB_NAME` in `backend/.env.example`.
2. Run the SQL schema in `backend/schema.sql` using phpMyAdmin or the MySQL CLI.
3. Copy `backend/.env.example` to `backend/.env` and update your MySQL settings, including `DB_PASSWORD`.

## Notes

- No `server/.env`, MySQL database, migration, or seed command is needed.
- The first app load creates sample data in browser storage.
- To reset the demo data, clear the browser site's local storage.
