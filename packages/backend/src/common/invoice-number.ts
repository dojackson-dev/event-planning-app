const PAD = 5;

/** True for the database's "that invoice number is taken" error. */
export function isInvoiceNumberClash(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  return error?.code === '23505' && /invoice_number/.test(error.message ?? '');
}

/**
 * The next INV-YYYY-NNNNN number: one more than the highest used this year by anyone. It must be read
 * with the admin client, since a user-scoped client only sees its own invoices and would reuse numbers
 * other owners hold. `skip` moves past numbers a failed insert showed are taken.
 */
export async function nextInvoiceNumber(
  admin: any,
  skip = 0,
  now: Date = new Date(),
): Promise<string> {
  const prefix = `INV-${now.getFullYear()}-`;
  const { data } = await admin
    .from('invoices')
    .select('invoice_number')
    .like('invoice_number', `${prefix}%`)
    .order('invoice_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  const match = /^INV-\d{4}-(\d+)$/.exec(data?.invoice_number ?? '');
  const next = (match ? parseInt(match[1], 10) : 0) + 1 + skip;
  return `${prefix}${String(next).padStart(PAD, '0')}`;
}

/**
 * Inserts an invoice under a fresh number, picking the next one again if two invoices are created at
 * the same moment. Any other error is returned for the caller to handle.
 */
export async function insertInvoiceWithNumber(
  admin: any,
  insert: (invoiceNumber: string) => PromiseLike<{ data: any; error: any }>,
  attempts = 5,
): Promise<{ data: any; error: any; invoiceNumber: string }> {
  let invoiceNumber = '';
  let result: { data: any; error: any } = { data: null, error: null };
  for (let attempt = 0; attempt < attempts; attempt++) {
    invoiceNumber = await nextInvoiceNumber(admin, attempt);
    result = await insert(invoiceNumber);
    if (!isInvoiceNumberClash(result.error)) break;
  }
  return { ...result, invoiceNumber };
}
