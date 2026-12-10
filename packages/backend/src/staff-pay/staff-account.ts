/**
 * Staff have no login of their own: a venue adds them to a roster and texts a shift link.
 * These helpers tie a roster entry to a signed-in account so the person can pick "Staff" at sign-in.
 */

/** Escapes LIKE wildcards so an email such as "a_b@x.com" only matches itself. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

export interface StaffLoginUser {
  id: string;
  email?: string | null;
  /** Only a confirmed email proves the person owns it, so only then may it link a roster entry. */
  emailConfirmed?: boolean;
}

/**
 * True when this account is an active staff member. A roster entry whose email equals the account's
 * confirmed email is linked on the spot. Never throws: a missing column (migration not run yet) or any
 * database error just means "not staff" so signing in keeps working.
 */
export async function userIsStaff(
  admin: any,
  user: StaffLoginUser,
): Promise<boolean> {
  try {
    const { data: linked, error } = await admin
      .from('staff_members')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .limit(1);
    if (error) return false;
    if (linked?.length) return true;

    const email = (user.email ?? '').trim();
    if (!user.emailConfirmed || !email) return false;

    const { data: claimed } = await admin
      .from('staff_members')
      .update({ user_id: user.id, updated_at: new Date().toISOString() })
      .ilike('email', escapeLike(email))
      .is('user_id', null)
      .eq('is_active', true)
      .select('id');
    return !!claimed?.length;
  } catch {
    return false;
  }
}
