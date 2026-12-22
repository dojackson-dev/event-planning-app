import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { FakeDb } from '../vendor-invoices/test-support/fake-db';
import { StaffPayService } from './staff-pay.service';

const OWNER = 'owner-1';
const PAST = '2020-03-02';
const FUTURE = '2099-01-01';
const NOW = Date.parse('2026-12-10T18:00:00Z');
const tok = (c: string) => c.repeat(32);
// Shift ids must look like UUIDs, so a single letter stands for one.
const uid = (c: string) =>
  `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`;

const shift = (id: string, over: Record<string, unknown> = {}) => ({
  id: uid(id),
  owner_id: OWNER,
  staff_member_id: 'm1',
  title: 'Bar',
  shift_date: PAST,
  status: 'scheduled',
  pay_type: 'hourly',
  rate: 20,
  clock_token: tok(id),
  clock_in_at: null,
  clock_out_at: null,
  ...over,
});

function setup() {
  const db = new FakeDb({
    staff_members: [
      { id: 'm1', owner_id: OWNER, name: 'Dee Booker', phone: '+16015550101' },
    ],
    staff_shifts: [
      shift('a'),
      shift('b', { status: 'clocked_in' }),
      shift('c', { shift_date: FUTURE }),
      shift('d', { pay_type: 'flat', rate: 100 }),
      shift('e', { status: 'submitted' }),
      shift('f', { status: 'cancelled' }),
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

const row = (db: FakeDb, id: string) =>
  db.rows('staff_shifts').find((s) => s.id === uid(id))!;

describe('a worker entering hours for a past shift', () => {
  it('sends them to the venue as submitted, and the venue approves what was reported', async () => {
    const { db, service } = setup();
    const seen = await service.submitHours(
      tok('a'),
      { start_time: '17:00', end_time: '23:30' },
      NOW,
    );
    expect(seen).toMatchObject({ status: 'submitted', reported_minutes: 390 });
    expect(row(db, 'a')).toMatchObject({
      status: 'submitted',
      reported_minutes: 390,
    });

    const approved = await service.approveShift(
      OWNER,
      'venue-user',
      uid('a'),
      {},
    );
    expect(approved).toMatchObject({
      status: 'approved',
      approved_minutes: 390,
      approved_amount: 130,
    });
  });

  it('counts a shift that ran past midnight, and works for a shift left clocked in', async () => {
    const { service } = setup();
    expect(
      await service.submitHours(
        tok('b'),
        { start_time: '22:00', end_time: '02:00' },
        NOW,
      ),
    ).toMatchObject({ status: 'submitted', reported_minutes: 240 });
  });

  it.each([
    [
      'a future shift',
      'c',
      { start_time: '17:00', end_time: '20:00' },
      BadRequestException,
    ],
    [
      'a flat-fee shift',
      'd',
      { start_time: '17:00', end_time: '20:00' },
      BadRequestException,
    ],
    [
      'hours already sent',
      'e',
      { start_time: '17:00', end_time: '20:00' },
      ConflictException,
    ],
    [
      'a cancelled shift',
      'f',
      { start_time: '17:00', end_time: '20:00' },
      ConflictException,
    ],
    [
      'identical times',
      'a',
      { start_time: '17:00', end_time: '17:00' },
      BadRequestException,
    ],
    [
      'over 16 hours',
      'a',
      { start_time: '06:00', end_time: '23:30' },
      BadRequestException,
    ],
    [
      'a malformed time',
      'a',
      { start_time: '5pm', end_time: '20:00' },
      BadRequestException,
    ],
    ['missing times', 'a', {}, BadRequestException],
  ])('is refused for %s', async (_why, id, input, error) => {
    const { db, service } = setup();
    const before = { ...row(db, id) };
    await expect(
      service.submitHours(tok(id), input, NOW),
    ).rejects.toBeInstanceOf(error);
    expect(row(db, id).status).toBe(before.status);
  });

  it('is refused for a link that is not valid', async () => {
    const { service } = setup();
    await expect(
      service.submitHours(
        'nope',
        { start_time: '17:00', end_time: '20:00' },
        NOW,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('a venue entering hours for a past shift', () => {
  it('approves an hourly shift nobody clocked, whether it is scheduled or left clocked in', async () => {
    const { service } = setup();
    expect(
      await service.approveShift(OWNER, 'venue-user', uid('a'), {
        minutes: 300,
      }),
    ).toMatchObject({
      status: 'approved',
      approved_minutes: 300,
      approved_amount: 100,
    });
    expect(
      await service.approveShift(OWNER, 'venue-user', uid('b'), {
        minutes: 90,
      }),
    ).toMatchObject({
      status: 'approved',
      approved_minutes: 90,
      approved_amount: 30,
    });
  });

  it('still needs hours for an unclocked hourly shift, and refuses a shift that has not happened', async () => {
    const { service } = setup();
    await expect(
      service.approveShift(OWNER, 'venue-user', uid('a'), {}),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.approveShift(OWNER, 'venue-user', uid('c'), { minutes: 60 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("cannot be done to another venue's shift", async () => {
    const { service } = setup();
    await expect(
      service.approveShift('someone-else', 'u', uid('a'), { minutes: 60 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
