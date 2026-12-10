import { BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';

/** An admin client whose every lookup finds nothing, so no invoices stand in the way of a delete. */
function noInvoices(deleteUser: jest.Mock, rows: Record<string, any[]> = {}) {
  return {
    auth: { admin: { deleteUser } },
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        neq: () => chain,
        limit: () => chain,
        then: (resolve: (v: unknown) => unknown) =>
          resolve({ data: rows[table] ?? [], error: null }),
      };
      return chain;
    },
  };
}

describe('AuthService', () => {
  it('ignores schema-missing cleanup errors when deleting an account', async () => {
    const fromMock = jest.fn((table: string) => ({
      delete: () => ({
        eq: () => ({
          error: {
            message: `Could not find the table 'public.${table}' in the schema cache`,
          },
        }),
      }),
      update: () => ({
        eq: () => ({
          error: {
            message: `Could not find the column 'assigned_to' of 'public.intake_forms' in the schema cache`,
          },
        }),
      }),
    }));

    const supabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
          error: null,
        }),
      },
      from: fromMock,
    };

    const adminSupabase = noInvoices(
      jest.fn().mockResolvedValue({ error: null }),
    );

    const supabaseService = {
      setAuthContext: jest.fn().mockReturnValue(supabase),
      getAdminClient: jest.fn().mockReturnValue(adminSupabase),
    };

    const service = new AuthService(supabaseService as any);

    await expect(service.deleteAccount('token-123')).resolves.toEqual({
      message: 'Account deleted successfully',
    });
    expect(adminSupabase.auth.admin.deleteUser).toHaveBeenCalledWith(
      'user-123',
    );
  });

  it('cleans up the remaining user-delete blocker tables before deleting auth user', async () => {
    const fromMock = jest.fn((table: string) => ({
      delete: () => ({ eq: () => ({ error: null }) }),
      update: () => ({ eq: () => ({ error: null }) }),
    }));

    const supabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-789' } },
          error: null,
        }),
      },
      from: fromMock,
    };

    const adminSupabase = noInvoices(
      jest.fn().mockResolvedValue({ error: null }),
    );

    const supabaseService = {
      setAuthContext: jest.fn().mockReturnValue(supabase),
      getAdminClient: jest.fn().mockReturnValue(adminSupabase),
    };

    const service = new AuthService(supabaseService as any);

    await expect(service.deleteAccount('token-789')).resolves.toEqual({
      message: 'Account deleted successfully',
    });

    const calledTables = fromMock.mock.calls.map(([table]) => table);
    expect(calledTables).toEqual(
      expect.arrayContaining([
        'notifications',
        'messages',
        'service_items',
        'intake_forms',
        'invites',
        'vendor_bookings',
        'vendor_reviews',
        'artist_accounts',
        'promoter_accounts',
        'client_profiles',
        'team_invitations',
        'activity_log',
        'users',
      ]),
    );
  });

  it('throws when admin user deletion fails', async () => {
    const supabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-456' } },
          error: null,
        }),
      },
      from: jest.fn().mockReturnValue({
        delete: () => ({ eq: () => ({ error: null }) }),
        update: () => ({ eq: () => ({ error: null }) }),
      }),
    };

    const adminSupabase = noInvoices(
      jest.fn().mockResolvedValue({
        error: { message: 'Delete failed for some reason' },
      }),
    );

    const supabaseService = {
      setAuthContext: jest.fn().mockReturnValue(supabase),
      getAdminClient: jest.fn().mockReturnValue(adminSupabase),
    };

    const service = new AuthService(supabaseService as any);

    await expect(service.deleteAccount('token-456')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses to delete the account, and removes nothing, while invoices are still unpaid', async () => {
    const fromMock = jest.fn();
    const supabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-owed' } },
          error: null,
        }),
      },
      from: fromMock,
    };
    const deleteUser = jest.fn().mockResolvedValue({ error: null });
    const adminSupabase = noInvoices(deleteUser, {
      vendor_accounts: [{ id: 'v1' }],
      vendor_invoices: [{ id: 'unpaid' }],
    });
    const supabaseService = {
      setAuthContext: jest.fn().mockReturnValue(supabase),
      getAdminClient: jest.fn().mockReturnValue(adminSupabase),
    };

    const service = new AuthService(supabaseService as any);

    await expect(service.deleteAccount('token-owed')).rejects.toThrow(
      /invoices are unpaid/,
    );
    expect(fromMock).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });
});
