import { BadRequestException } from '@nestjs/common';

const MISSING_SCHEMA =
  /Could not find the (table|column)|schema cache|does not exist/i;

/**
 * "Outstanding" means sent and not settled. Written as exclusions so a status a table does not have
 * (the owner invoices type has no 'viewed', say) can never make the lookup itself fail.
 */
const SETTLED = ['draft', 'paid', 'cancelled'];
const SETTLED_TEXT_STATUS = [...SETTLED, 'refunded'];

type Rows = { data: any[] | null; error: { message?: string } | null };

/** A table or column that does not exist yet means there is nothing to find; any other failure stops the delete. */
function rowsOrThrow({ data, error }: Rows): any[] {
  if (error) {
    if (MISSING_SCHEMA.test(error.message ?? '')) return [];
    throw new BadRequestException(
      'We could not check what you are owed or owe right now. Please try again in a moment.',
    );
  }
  return data ?? [];
}

async function idsWhere(
  admin: any,
  table: string,
  column: string,
  value: string,
): Promise<string[]> {
  const rows = rowsOrThrow(
    (await admin.from(table).select('id').eq(column, value)) as Rows,
  );
  return rows.map((r) => r.id as string);
}

async function hasOutstanding(
  admin: any,
  table: string,
  column: string,
  values: string[],
  settled: string[],
): Promise<boolean> {
  if (values.length === 0) return false;
  let query = admin.from(table).select('id').in(column, values);
  for (const status of settled) query = query.neq('status', status);
  return rowsOrThrow((await query.limit(1)) as Rows).length > 0;
}

async function hasUnpaidApprovedShift(
  admin: any,
  column: string,
  values: string[],
): Promise<boolean> {
  if (values.length === 0) return false;
  const rows = rowsOrThrow(
    (await admin
      .from('staff_shifts')
      .select('id')
      .in(column, values)
      .eq('status', 'approved')
      .limit(1)) as Rows,
  );
  return rows.length > 0;
}

/**
 * Deleting an account erases the money records tied to it, so refuse while any is unsettled:
 *  - invoices the person sent that are unpaid (sent, viewed, partly paid, processing or overdue)
 *  - vendor invoices addressed to the person's venue that are unpaid
 *  - approved staff shifts that have not been paid, whether the person is the worker or the venue
 * Drafts, paid, cancelled and refunded invoices do not block.
 */
export async function assertNoOutstandingInvoices(
  admin: any,
  userId: string,
): Promise<void> {
  const [vendorIds, artistIds, promoterIds, venueIds, staffIds] =
    await Promise.all([
      idsWhere(admin, 'vendor_accounts', 'user_id', userId),
      idsWhere(admin, 'artist_accounts', 'user_id', userId),
      idsWhere(admin, 'promoter_accounts', 'user_id', userId),
      idsWhere(admin, 'owner_accounts', 'primary_owner_id', userId),
      idsWhere(admin, 'staff_members', 'user_id', userId),
    ]);

  const unpaid = await Promise.all([
    hasOutstanding(admin, 'invoices', 'owner_id', [userId], SETTLED),
    hasOutstanding(
      admin,
      'vendor_invoices',
      'vendor_account_id',
      vendorIds,
      SETTLED_TEXT_STATUS,
    ),
    hasOutstanding(
      admin,
      'artist_invoices',
      'artist_account_id',
      artistIds,
      SETTLED_TEXT_STATUS,
    ),
    hasOutstanding(
      admin,
      'promoter_invoices',
      'promoter_account_id',
      promoterIds,
      SETTLED_TEXT_STATUS,
    ),
    hasOutstanding(
      admin,
      'vendor_invoices',
      'owner_account_id',
      venueIds,
      SETTLED_TEXT_STATUS,
    ),
  ]);
  if (unpaid.some(Boolean)) {
    throw new BadRequestException(
      'You cannot delete your account while invoices are unpaid, whether you sent them or they are addressed to you. Collect payment, cancel them, or pay them first, then try again.',
    );
  }

  const unpaidShifts = await Promise.all([
    hasUnpaidApprovedShift(admin, 'owner_id', [userId]),
    hasUnpaidApprovedShift(admin, 'staff_member_id', staffIds),
  ]);
  if (unpaidShifts.some(Boolean)) {
    throw new BadRequestException(
      'You cannot delete your account while approved staff shifts are still unpaid. Finish paying them first, then try again.',
    );
  }
}
