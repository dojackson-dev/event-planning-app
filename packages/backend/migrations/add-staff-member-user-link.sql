-- Lets a staff roster entry belong to a login, so a worker who also signed up as a vendor/promoter
-- can choose "Staff" when they sign in. Deleting the account keeps the roster row (payroll history).
-- Safe to run more than once. Run on the Supabase SQL editor for each environment.

ALTER TABLE public.staff_members
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS staff_members_user_idx
  ON public.staff_members (user_id)
  WHERE user_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';
