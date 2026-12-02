ALTER TABLE vendor_bookings
  ADD COLUMN IF NOT EXISTS owner_booking_invoice_deleted_at TIMESTAMPTZ;
