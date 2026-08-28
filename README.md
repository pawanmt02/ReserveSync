# ReserveSync

IIT Guwahati sports facility booking system prototype.

## Run locally

```bash
npm install
npm run dev
```

Run the API separately with:

```bash
npm run server
```

Or run both processes together:

```bash
npm run dev:full
```

The API is available at `http://127.0.0.1:3001/api/v1`. The local backend uses an in-memory repository with per-slot locking and idempotency; use `database/schema.sql` as the PostgreSQL persistence contract for production deployment.

The current milestone includes the responsive booking workspace, reservation confirmation, waitlist enrollment, smart allocation entry point, and the local API service contract. PostgreSQL and Redis deployment wiring remain production infrastructure work.
