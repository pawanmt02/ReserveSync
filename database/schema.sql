CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE facilities (
    facility_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    sport_type VARCHAR(50) NOT NULL,
    capacity INT NOT NULL DEFAULT 1 CHECK (capacity > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE time_slots (
    slot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    CONSTRAINT chk_slot_duration CHECK (end_time > start_time)
);

CREATE TABLE bookings (
    booking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE RESTRICT,
    slot_id UUID NOT NULL REFERENCES time_slots(slot_id) ON DELETE RESTRICT,
    booking_date DATE NOT NULL,
    user_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('CONFIRMED', 'CANCELLED', 'EXPIRED')),
    idempotency_key VARCHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_unique_active_booking
    ON bookings (facility_id, slot_id, booking_date)
    WHERE status = 'CONFIRMED';

CREATE INDEX idx_bookings_availability
    ON bookings (facility_id, booking_date, slot_id)
    WHERE status = 'CONFIRMED';

CREATE TABLE waitlists (
    waitlist_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE RESTRICT,
    slot_id UUID NOT NULL REFERENCES time_slots(slot_id) ON DELETE RESTRICT,
    booking_date DATE NOT NULL,
    user_id UUID NOT NULL,
    priority_score INT NOT NULL DEFAULT 0,
    queue_position INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'OFFERED', 'EXPIRED', 'FULFILLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_one_active_waitlist_entry
    ON waitlists (facility_id, slot_id, booking_date, user_id)
    WHERE status IN ('WAITING', 'OFFERED');
