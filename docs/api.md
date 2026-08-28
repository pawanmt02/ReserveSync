# ReserveSync API contract

Base path: `/api/v1`

## Health

`GET /health` returns the API status and active storage mode.

## Facilities

`GET /facilities`

Returns active facilities and their current occupancy summary.

`GET /facilities/:id/availability?date=YYYY-MM-DD`

Returns all configured time slots with `available`, `booked`, or `waitlist` state.

## Booking

`POST /bookings`

```json
{
  "facility_id": "uuid",
  "slot_id": "uuid",
  "booking_date": "2025-03-18",
  "user_id": "uuid",
  "idempotency_key": "client-generated-uuid"
}
```

The handler should run one database transaction at `READ COMMITTED`, acquire the facility/date/slot mutex before querying, and treat the partial unique index as the final authority. A repeated `idempotency_key` returns the original booking; a competing confirmed booking returns `409 Conflict` with alternative suggestions in `error.alternatives`.

`DELETE /bookings/:id`

Cancels a confirmed booking in a transaction, invalidates the availability cache, emits an availability event, and offers the slot to the next eligible waitlist entry.

## Waitlist

`POST /waitlists`

```json
{
  "facility_id": "uuid",
  "slot_id": "uuid",
  "booking_date": "2025-03-18",
  "user_id": "uuid"
}
```

Creates one active entry per user and returns the current queue position.

## Recommendations

`GET /recommendations/smart-allocation?facility_id=uuid&slot_id=uuid&date=YYYY-MM-DD`

Returns ranked alternatives using time proximity, demand pressure, and facility suitability. The target weights are `0.5`, `0.3`, and `0.2` respectively.
