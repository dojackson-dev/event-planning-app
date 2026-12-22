-- Hours a worker reports themselves for a past shift they did not clock (via their shift link).
-- The venue still reviews and approves them. Safe to run more than once.

ALTER TABLE public.staff_shifts
  ADD COLUMN IF NOT EXISTS reported_minutes integer
    CHECK (reported_minutes IS NULL OR (reported_minutes > 0 AND reported_minutes <= 960)),
  ADD COLUMN IF NOT EXISTS reported_at timestamptz;

NOTIFY pgrst, 'reload schema';
