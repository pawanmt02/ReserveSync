# Implementation plan

## Milestone 1: Core engine

- [x] Responsive booking workspace
- [x] Facility and slot state model
- [x] Reservation confirmation and waitlist interaction
- [x] PostgreSQL schema and invariant indexes
- [x] API contract

## Milestone 2: Concurrency layer

- [ ] Add API service and PostgreSQL connection pool
- [ ] Add Redis mutex with bounded TTL and owner token
- [ ] Translate SQLSTATE `23505` to a structured `409 Conflict`
- [ ] Add idempotent retry handling
- [ ] Add 50-worker race benchmark

## Milestone 3: Intelligence modules

- [ ] Add demand aggregation job
- [ ] Implement alternative-slot scoring
- [ ] Implement cancellation-to-waitlist offer cascade
- [ ] Add WebSocket availability events

## Milestone 4: Operations

- [ ] Add maintenance windows
- [ ] Add utilization dashboard
- [ ] Add audit events and admin roles
