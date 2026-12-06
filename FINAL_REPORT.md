# LabInventory final report

The existing French React interface now uses a Flask JSON API. The backend stores equipment, categories, maintenance, activity history and settings in SQL tables. SQLite supports local execution and Azure SQL Database supports cloud persistence. One App Service process serves the frontend and API on the same origin.

## Delivered

- Equipment creation, editing, deletion, search, filters, pagination, grid and table views, details, and status changes.
- Category management, maintenance scheduling and status changes, and dated activity history.
- Persistent settings for laboratory details, date format, table spacing and maintenance reminders.
- A deployment ZIP and repeatable deployment script for Linux App Service F1. The Azure instructions use the Azure SQL free allowance with automatic suspension at the monthly limit.

## Verification

- Six API integration tests passed. They covered persistent equipment and settings, category rename and deletion, maintenance history, invalid input, repeated status updates and concurrent creations.
- TypeScript checks, the Vite production build, Bash syntax checks and ZIP integrity checks passed.
- A jsdom integration test ran the compiled UI against Flask from two separately extracted application releases. The second release recovered the same equipment ID, status, maintenance record and settings from a shared SQLite database.
- Chromium and a TCP-based local server were blocked by the environment’s socket restrictions. The UI test exercised interactions through the Flask test client. Browser rendering and styling still need a normal browser check.
- Vite reported a bundle-size warning for the main JavaScript chunk. The production build succeeded.

## Deployment status

No Azure resources were provisioned. Azure CLI and an authenticated subscription were unavailable in this environment. The Azure SQL connection, App Service deployment and persistence after a live Azure redeploy remain to be verified. Follow the deployment and verification steps in the [README](README.md).

The original frontend lockfile referenced dependencies that were unavailable in the environment’s package cache, and registry access was restricted. The frontend lockfile now uses compatible cached releases of Vite, Recharts, Lucide React and oxfmt. The built application and deployment archive were generated using this lockfile.

## Shutdown

The work was saved before running `systemctl poweroff`. The command failed because this session was denied access to the system bus. The computer was not shut down.
