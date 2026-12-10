import { ConfigService } from '@nestjs/config';
import { VendorInvoicesService } from './vendor-invoices.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SmsNotificationsService } from '../messaging/sms-notifications.service';
import { FakeDb } from './test-support/fake-db';

describe('owner-booking invoice deletion', () => {
  it('does not recreate a deleted invoice when the owner invoice list loads', async () => {
    const db = Object.assign(
      new FakeDb({
        vendor_accounts: [
          { id: 'vendor-1', user_id: 'vendor-user', business_name: 'Savour' },
        ],
        vendor_bookings: [
          {
            id: 'booking-1',
            vendor_account_id: 'vendor-1',
            owner_account_id: 'owner-account',
            agreed_amount: 500,
            booked_by_user_id: 'owner-user',
            event_name: 'Dinner',
            vendor_accounts: { id: 'vendor-1', business_name: 'Savour' },
          },
        ],
        vendor_invoices: [
          {
            id: 'invoice-1',
            vendor_account_id: 'vendor-1',
            owner_account_id: 'owner-account',
            vendor_booking_id: 'booking-1',
            invoice_type: 'owner_booking',
            status: 'sent',
            amount_paid: 0,
            stripe_checkout_session_id: null,
          },
        ],
        owner_accounts: [
          { id: 'owner-account', primary_owner_id: 'owner-user' },
        ],
        users: [
          {
            id: 'owner-user',
            email: 'owner@example.com',
            phone_number: null,
          },
        ],
      }),
      {
        auth: {
          admin: {
            getUserById: jest.fn().mockResolvedValue({
              data: {
                user: { email: 'owner@example.com', user_metadata: {} },
              },
              error: null,
            }),
          },
        },
      },
    );

    const service = new VendorInvoicesService(
      { getAdminClient: () => db } as unknown as SupabaseService,
      {
        get: (key: string, fallback?: string) =>
          key === 'STRIPE_SECRET_KEY' ? 'sk_test_x' : fallback,
      } as unknown as ConfigService,
      {} as unknown as SmsNotificationsService,
    );

    await service.deleteInvoice('vendor-user', 'invoice-1');

    expect(db.rows('vendor_invoices')).toHaveLength(0);
    expect(
      db.rows('vendor_bookings')[0].owner_booking_invoice_deleted_at,
    ).toBeTruthy();
    expect(
      await service.listOwnerBookingInvoices('owner-account', 'owner-user'),
    ).toEqual([]);
    expect(db.rows('vendor_invoices')).toHaveLength(0);
  });
});
