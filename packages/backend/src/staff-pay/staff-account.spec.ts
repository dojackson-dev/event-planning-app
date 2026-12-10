import { randomUUID } from 'crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { FakeDb } from '../vendor-invoices/test-support/fake-db';
import { StaffPayService } from './staff-pay.service';
import { userIsStaff } from './staff-account';

const NATALIE = 'user-natalie';
const IRIS = 'user-iris';
const TOKEN_A = 'a'.repeat(32);
const TOKEN_B = 'b'.repeat(32);

function setup() {
  const db = new FakeDb({
    staff_members: [
      {
        id: 'm-natalie',
        owner_id: 'owner-1',
        name: 'Natalie Cole',
        phone: '+16015550101',
        email: 'Natalie_C@example.com',
        is_active: true,
        user_id: null,
      },
      {
        id: 'm-lookalike',
        owner_id: 'owner-1',
        name: 'Someone Else',
        phone: '+16015550102',
        email: 'natalieXc@example.com',
        is_active: true,
        user_id: null,
      },
      {
        id: 'm-iris',
        owner_id: 'owner-1',
        name: 'Iris Young',
        phone: '+16015550103',
        email: null,
        is_active: true,
        user_id: null,
      },
      {
        id: 'm-iris-other-venue',
        owner_id: 'owner-2',
        name: 'Iris Young',
        phone: '+16015550103',
        email: null,
        is_active: true,
        user_id: IRIS,
      },
      {
        id: 'm-inactive',
        owner_id: 'owner-1',
        name: 'Gone Away',
        phone: '+16015550104',
        email: 'gone@example.com',
        is_active: false,
        user_id: null,
      },
    ],
    staff_shifts: [
      {
        id: 's-iris-1',
        owner_id: 'owner-1',
        staff_member_id: 'm-iris',
        title: 'Bar',
        shift_date: '2026-12-12',
        status: 'scheduled',
        pay_type: 'hourly',
        rate: 20,
        clock_token: TOKEN_A,
      },
      {
        id: 's-iris-2',
        owner_id: 'owner-2',
        staff_member_id: 'm-iris-other-venue',
        title: 'Door',
        shift_date: '2026-12-13',
        status: 'approved',
        pay_type: 'flat',
        rate: 100,
        approved_amount: 100,
        clock_token: TOKEN_B,
      },
      {
        id: 's-natalie',
        owner_id: 'owner-1',
        staff_member_id: 'm-natalie',
        title: 'Setup',
        shift_date: '2026-12-11',
        status: 'scheduled',
        pay_type: 'hourly',
        rate: 18,
        clock_token: 'c'.repeat(32),
      },
    ],
    owner_accounts: [
      { id: 'a1', primary_owner_id: 'owner-1', business_name: 'The Rookery' },
      { id: 'a2', primary_owner_id: 'owner-2', business_name: 'Second Venue' },
    ],
  });
  db.nextId = () => randomUUID();
  const service = new StaffPayService(
    { getAdminClient: () => db } as any,
    { get: () => 'https://www.eventecos.com' } as any,
    { sendOne: jest.fn() } as any,
  );
  return { db, service };
}

const userId = (db: FakeDb, id: string) =>
  db.rows('staff_members').find((m) => m.id === id)?.user_id;

describe('signing in as staff', () => {
  it('links a roster entry to the account whose confirmed email matches, ignoring case and look-alikes', async () => {
    const { db } = setup();
    const isStaff = await userIsStaff(db, {
      id: NATALIE,
      email: 'natalie_c@EXAMPLE.com',
      emailConfirmed: true,
    });
    expect(isStaff).toBe(true);
    expect(userId(db, 'm-natalie')).toBe(NATALIE);
    expect(userId(db, 'm-lookalike')).toBeNull();
  });

  it('does not link on an email the person has not confirmed', async () => {
    const { db } = setup();
    const isStaff = await userIsStaff(db, {
      id: NATALIE,
      email: 'Natalie_C@example.com',
      emailConfirmed: false,
    });
    expect(isStaff).toBe(false);
    expect(userId(db, 'm-natalie')).toBeNull();
  });

  it('recognises an account that is already linked, and leaves deactivated staff out', async () => {
    const { db } = setup();
    expect(await userIsStaff(db, { id: IRIS, emailConfirmed: false })).toBe(
      true,
    );
    expect(
      await userIsStaff(db, {
        id: 'user-gone',
        email: 'gone@example.com',
        emailConfirmed: true,
      }),
    ).toBe(false);
  });

  it('never blocks sign-in when the lookup fails', async () => {
    const broken = {
      from: () => {
        throw new Error('column staff_members.user_id does not exist');
      },
    };
    await expect(
      userIsStaff(broken, { id: NATALIE, emailConfirmed: true }),
    ).resolves.toBe(false);
  });
});

describe('a worker’s own shifts', () => {
  it('lists shifts across venues for the linked account only, newest first', async () => {
    const { service } = setup();
    const mine = await service.myShifts(IRIS);
    expect(mine.shifts.map((s: any) => s.id)).toEqual(['s-iris-2']);
    expect(mine.shifts[0]).toMatchObject({
      venue_name: 'Second Venue',
      approved_amount: 100,
    });
    expect(await service.myShifts('nobody')).toEqual({
      venues: [],
      shifts: [],
    });
  });

  it('claims a roster entry from the texted shift link, which then shows up in My Shifts', async () => {
    const { db, service } = setup();
    await service.claimShiftLink(IRIS, TOKEN_A);
    expect(userId(db, 'm-iris')).toBe(IRIS);
    const mine = await service.myShifts(IRIS);
    expect(mine.shifts.map((s: any) => s.id)).toEqual(['s-iris-2', 's-iris-1']);
    expect(mine.venues.map((v: any) => v.name).sort()).toEqual([
      'Second Venue',
      'The Rookery',
    ]);
  });

  it('refuses to move a roster entry that belongs to another account, and rejects bad links', async () => {
    const { service } = setup();
    await service.claimShiftLink(IRIS, TOKEN_A);
    await expect(
      service.claimShiftLink(NATALIE, TOKEN_A),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.claimShiftLink(NATALIE, 'nope'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
