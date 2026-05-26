# Office Computer Inventory System

A frontend-only office computer and device inventory management demo.

The app runs entirely in the browser with React, Vite, and Tailwind CSS. Sample data, login sessions, staff accounts, personnel, and inventory records are saved in `localStorage`, so no backend server or MySQL database is required.

## Stack

- Frontend: React, Vite, Tailwind CSS
- Data: Browser `localStorage`
- Auth: Local demo login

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

Start the frontend:

```powershell
npm run dev
```

Open:

```text
http://localhost:5173
```

Default demo accounts:

```text
Username: admin
Password: password

Username: staff
Password: password
```

## Notes

- No `server/.env`, MySQL database, migration, or seed command is needed.
- The first app load creates sample data in browser storage.
- To reset the demo data, clear the browser site's local storage.
