import { BadRequestException } from '@nestjs/common';
import { FakeDb } from '../vendor-invoices/test-support/fake-db';
import { assertNoOutstandingInvoices } from './account-delete-guard';

const USER = 'user-1';

function setup(seed: Record<string, any[]> = {}) {
  return new FakeDb({
    vendor_accounts: [{ id: 'v1', user_id: USER }],
    artist_accounts: [{ id: 'a1', user_id: USER }],
    promoter_accounts: [{ id: 'p1', user_id: USER }],
    ...seed,
  });
}

describe('deleting an account with unpaid invoices', () => {
  it.each([
    ['vendor', 'vendor_invoices', { vendor_account_id: 'v1' }],
    ['artist', 'artist_invoices', { artist_account_id: 'a1' }],
    ['promoter', 'promoter_invoices', { promoter_account_id: 'p1' }],
    ['venue owner', 'invoices', { owner_id: USER }],
  ])(
    'is refused for a %s with an invoice still owed',
    async (_who, table, link) => {
      for (const status of [
        'sent',
        'viewed',
        'overdue',
        'partial',
        'processing',
      ]) {
        const db = setup({ [table]: [{ id: 'i1', status, ...link }] });
        await expect(
          assertNoOutstandingInvoices(db, USER),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    },
  );

  it('is allowed when every invoice is a draft, paid, cancelled or refunded', async () => {
    const db = setup({
      vendor_invoices: ['draft', 'paid', 'cancelled', 'refunded'].map(
        (status, n) => ({ id: `v${n}`, status, vendor_account_id: 'v1' }),
      ),
      invoices: ['draft', 'paid', 'cancelled'].map((status, n) => ({
        id: `o${n}`,
        status,
        owner_id: USER,
      })),
    });
    await expect(
      assertNoOutstandingInvoices(db, USER),
    ).resolves.toBeUndefined();
  });

  it('ignores unpaid invoices that belong to someone else', async () => {
    const db = setup({
      vendor_invoices: [
        { id: 'x', status: 'sent', vendor_account_id: 'someone-else' },
      ],
      invoices: [{ id: 'y', status: 'sent', owner_id: 'someone-else' }],
    });
    await expect(
      assertNoOutstandingInvoices(db, USER),
    ).resolves.toBeUndefined();
  });

  it('is refused for a venue with an unpaid vendor invoice addressed to it, until that is paid or cancelled', async () => {
    const venue = { owner_accounts: [{ id: 'o1', primary_owner_id: USER }] };
    await expect(
      assertNoOutstandingInvoices(
        setup({
          ...venue,
          vendor_invoices: [
            { id: 'i1', status: 'sent', owner_account_id: 'o1' },
          ],
        }),
        USER,
      ),
    ).rejects.toThrow(/invoices are unpaid/);
    await expect(
      assertNoOutstandingInvoices(
        setup({
          ...venue,
          vendor_invoices: [
            { id: 'i1', status: 'draft', owner_account_id: 'o1' },
            { id: 'i2', status: 'paid', owner_account_id: 'o1' },
          ],
        }),
        USER,
      ),
    ).resolves.toBeUndefined();
  });

  it('is refused while approved staff shifts are unpaid, for the worker and for the venue', async () => {
    const worker = {
      staff_members: [{ id: 'm1', user_id: USER, owner_id: 'other-venue' }],
      staff_shifts: [
        {
          id: 's1',
          status: 'approved',
          staff_member_id: 'm1',
          owner_id: 'other-venue',
        },
      ],
    };
    await expect(
      assertNoOutstandingInvoices(setup(worker), USER),
    ).rejects.toThrow(/staff shifts are still unpaid/);

    const venue = {
      staff_members: [{ id: 'm2', user_id: null, owner_id: USER }],
      staff_shifts: [
        { id: 's2', status: 'approved', staff_member_id: 'm2', owner_id: USER },
      ],
    };
    await expect(
      assertNoOutstandingInvoices(setup(venue), USER),
    ).rejects.toThrow(/staff shifts are still unpaid/);
  });

  it('lets staff shifts that are scheduled, paid or cancelled, or belong to others, go through', async () => {
    const db = setup({
      staff_members: [{ id: 'm1', user_id: USER, owner_id: 'other-venue' }],
      staff_shifts: [
        ...['scheduled', 'submitted', 'paid', 'cancelled'].map((status, n) => ({
          id: `s${n}`,
          status,
          staff_member_id: 'm1',
          owner_id: 'other-venue',
        })),
        {
          id: 'x',
          status: 'approved',
          staff_member_id: 'm-else',
          owner_id: 'else',
        },
      ],
    });
    await expect(
      assertNoOutstandingInvoices(db, USER),
    ).resolves.toBeUndefined();
  });

  it('is allowed for a person with no business accounts at all', async () => {
    const db = new FakeDb({});
    await expect(
      assertNoOutstandingInvoices(db, 'nobody'),
    ).resolves.toBeUndefined();
  });

  it('treats a table that does not exist yet as having nothing owed, but stops on any other database error', async () => {
    const failing = (message: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        neq: () => chain,
        limit: () => chain,
        then: (resolve: (v: unknown) => unknown) =>
          resolve({ data: null, error: { message } }),
      };
      return { from: () => chain };
    };
    await expect(
      assertNoOutstandingInvoices(
        failing(
          `Could not find the table 'public.artist_invoices' in the schema cache`,
        ),
        USER,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertNoOutstandingInvoices(failing('connection reset'), USER),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
