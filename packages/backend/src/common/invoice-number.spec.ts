import { FakeDb } from '../vendor-invoices/test-support/fake-db';
import {
  insertInvoiceWithNumber,
  isInvoiceNumberClash,
  nextInvoiceNumber,
} from './invoice-number';

const YEAR = new Date().getFullYear();
const num = (n: number) => `INV-${YEAR}-${String(n).padStart(5, '0')}`;

describe('the next invoice number', () => {
  it('is one more than the highest number this year, not the newest row, and ignores other years and formats', async () => {
    const db = new FakeDb({
      invoices: [
        { id: 'a', invoice_number: num(41), created_at: '2026-01-01' },
        { id: 'b', invoice_number: num(7), created_at: '2026-06-01' },
        {
          id: 'c',
          invoice_number: `INV-${YEAR - 1}-09999`,
          created_at: '2025-01-01',
        },
        {
          id: 'd',
          invoice_number: 'BINV-2026-00099',
          created_at: '2026-07-01',
        },
      ],
    });
    expect(await nextInvoiceNumber(db)).toBe(num(42));
    expect(await nextInvoiceNumber(db, 2)).toBe(num(44));
  });

  it('starts at 1 when there are none', async () => {
    expect(await nextInvoiceNumber(new FakeDb({ invoices: [] }))).toBe(num(1));
  });
});

describe('creating an invoice under a number', () => {
  const clash = {
    code: '23505',
    message:
      'duplicate key value violates unique constraint "invoices_invoice_number_key"',
  };

  it('tries the next number again when one is taken at the same moment', async () => {
    const db = new FakeDb({ invoices: [{ id: 'a', invoice_number: num(5) }] });
    const tried: string[] = [];
    const result = await insertInvoiceWithNumber(db, (n) => {
      tried.push(n);
      return Promise.resolve(
        tried.length < 3
          ? { data: null, error: clash }
          : { data: { id: 'new' }, error: null },
      );
    });
    expect(tried).toEqual([num(6), num(7), num(8)]);
    expect(result).toMatchObject({
      data: { id: 'new' },
      error: null,
      invoiceNumber: num(8),
    });
  });

  it('returns any other error straight away, and gives up after the attempts run out', async () => {
    const db = new FakeDb({ invoices: [] });
    const other = { code: '23503', message: 'foreign key' };
    const insertOther = jest
      .fn()
      .mockResolvedValue({ data: null, error: other });
    expect((await insertInvoiceWithNumber(db, insertOther)).error).toBe(other);
    expect(insertOther).toHaveBeenCalledTimes(1);

    const always = jest.fn().mockResolvedValue({ data: null, error: clash });
    expect((await insertInvoiceWithNumber(db, always, 3)).error).toBe(clash);
    expect(always).toHaveBeenCalledTimes(3);
  });

  it('recognises only an invoice-number clash', () => {
    expect(isInvoiceNumberClash(clash)).toBe(true);
    expect(
      isInvoiceNumberClash({ code: '23505', message: 'public_token' }),
    ).toBe(false);
    expect(isInvoiceNumberClash(null)).toBe(false);
  });
});
