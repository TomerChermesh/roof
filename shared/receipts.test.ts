import { describe, expect, it } from 'vitest'
import { cityName, redactIds, extractAmount, extractDueDate, extractPeriod, gmailQuery, htmlToText, parseEmail } from './receipts'

describe('extractAmount', () => {
  it('reads the labelled total in shekels', () => {
    expect(extractAmount('סה"כ לתשלום: 412.36 ₪')).toEqual({ amount: 41236, currency: 'ILS' })
    expect(extractAmount('סכום לתשלום ₪1,240.50')).toEqual({ amount: 124050, currency: 'ILS' })
    expect(extractAmount('הסכום לתשלום הוא 89 ש"ח')).toEqual({ amount: 8900, currency: 'ILS' })
  })
  it('falls back to any shekel amount', () => {
    expect(extractAmount('חויבתם ב-₪ 59.90 החודש')).toEqual({ amount: 5990, currency: 'ILS' })
  })
  it('reads dollar receipts', () => {
    expect(extractAmount('Total $9.99')).toEqual({ amount: 999, currency: 'USD' })
  })
  it('returns null with no amount', () => {
    expect(extractAmount('שלום, מצורף החשבון')).toBeNull()
  })
})

describe('dates', () => {
  it('finds the due date', () => {
    expect(extractDueDate('יש לשלם עד 15/01/2027')).toBe('2027-01-15')
    expect(extractDueDate('מועד התשלום: 3.2.27')).toBe('2027-02-03')
  })
  it('finds the billing period', () => {
    expect(extractPeriod('תקופת החשבון: 01/10/2026 - 30/11/2026')).toEqual({ start: '2026-10-01', end: '2026-11-30' })
  })
})

describe('parseEmail', () => {
  it('parses an electricity bill', () => {
    const bill = parseEmail({
      from: 'חברת החשמל <noreply@iec.co.il>',
      subject: 'החשבון החודשי שלך מחברת החשמל',
      text: 'תקופת החשבון: 01/10/2026 - 30/11/2026\nסה"כ לתשלום: 612.40 ₪\nלתשלום עד 20/12/2026',
      date: '2026-12-05',
    })
    expect(bill).toMatchObject({ category: 'electricity', amount: 61240, dueDate: '2026-12-20', status: 'open', periodStart: '2026-10-01' })
  })

  it('marks a receipt as paid', () => {
    const bill = parseEmail({
      from: 'Bezeq <billing@bezeq.co.il>',
      subject: 'קבלה על תשלום',
      text: 'תודה על התשלום. סכום החיוב: 99.90 ₪',
      date: '2026-12-01',
    })
    expect(bill).toMatchObject({ category: 'internet', status: 'paid', amount: 9990 })
  })

  it('marks direct debit as autopay', () => {
    const bill = parseEmail({
      from: 'Partner <invoice@partner.co.il>',
      subject: 'חשבונית חודשית - סלולר',
      text: 'סה"כ לחיוב 45.00 ₪. הסכום ייגבה בהוראת קבע',
      date: '2026-12-02',
    })
    expect(bill).toMatchObject({ category: 'phone', status: 'autopay' })
  })

  it('treats Partner fiber as internet', () => {
    const bill = parseEmail({
      from: 'Partner <invoice@partner.co.il>',
      subject: 'חשבונית פרטנר סיבים',
      text: 'סה"כ לתשלום 129 ₪',
      date: '2026-12-02',
    })
    expect(bill?.category).toBe('internet')
  })

  it('reads arnona from a municipality domain', () => {
    const bill = parseEmail({
      from: 'עיריית תל אביב <arnona@tel-aviv.gov.il>',
      subject: 'דרישת תשלום ארנונה',
      text: 'סכום לתשלום: 1,180.00 ₪ מועד תשלום אחרון 01.01.2027',
      date: '2026-12-10',
    })
    expect(bill).toMatchObject({ category: 'arnona', amount: 118000, dueDate: '2027-01-01' })
  })

  it('ignores a Google calendar invite', () => {
    expect(parseEmail({ from: 'Google Calendar <calendar-notification@google.com>', subject: 'Invitation: Dinner', text: 'Join us at 8pm', date: '2026-12-01' })).toBeNull()
  })

  it('reads a Google One receipt as a paid subscription', () => {
    const bill = parseEmail({ from: 'Google Payments <payments-noreply@google.com>', subject: 'Your Google One receipt', text: 'Total: ₪7.90', date: '2026-12-01' })
    expect(bill).toMatchObject({ category: 'cloud', status: 'paid', amount: 790 })
  })

  it('uses household sender rules', () => {
    const bill = parseEmail(
      { from: 'Va\'ad Bayit <vaad@gmail.com>', subject: 'ועד בית דצמבר', text: 'לתשלום 150 ש"ח', date: '2026-12-01' },
      [{ match: 'vaad@gmail.com', category: 'other' }],
    )
    expect(bill).toMatchObject({ category: 'other', amount: 15000 })
  })

  it('ignores newsletters from unknown senders', () => {
    expect(parseEmail({ from: 'Shop <news@shop.com>', subject: 'מבצע 50% הנחה', text: 'רק ₪99', date: '2026-12-01' })).toBeNull()
  })
})

describe('helpers', () => {
  it('strips html', () => {
    expect(htmlToText('<p>סה&quot;כ&nbsp;<b>₪10</b></p><style>x{}</style>')).toBe('סה"כ ₪10')
  })
  it('builds a gmail query', () => {
    const q = gmailQuery(30, [{ match: 'vaad@gmail.com', category: 'other' }])
    expect(q).toContain('newer_than:30d')
    expect(q).toContain('from:iec.co.il')
    expect(q).toContain('from:vaad@gmail.com')
  })
})

describe('apple receipt', () => {
  const body = `Receipt\n13 December 2026\nOrder ID: MLV5H4Y4ZJ\niCloud+ with 200 GB of storage (Monthly)\nRenews 14 January 2027\n₪11.90\nBilling and Payment\nMastercard •••• 1234\n₪11.90\nTM and © 2026 Apple Distribution International Ltd.`
  it('reads ₪11.90, not the year next to it', () => {
    expect(extractAmount(body)).toEqual({ amount: 1190, currency: 'ILS' })
  })
  it('never takes a year before a shekel sign as the amount', () => {
    expect(extractAmount('חודש דצמבר 2026 ש"ח\nסכום 45.50 ש"ח')).toEqual({ amount: 4550, currency: 'ILS' })
  })
})

describe('cityName', () => {
  it('keeps the city and drops the words after it', () => {
    expect(cityName('עיריית הרצליה  קבלת תשלום')).toBe('עיריית הרצליה')
    expect(cityName("עיריית רעננה מס' 123")).toBe('עיריית רעננה')
    expect(cityName('עיריית הוד השרון חשבון ארנונה')).toBe('עיריית הוד השרון')
    expect(cityName('מועצה מקומית כוכב יאיר')).toBe('מועצה מקומית כוכב יאיר')
  })
})

describe('not bills and private details', () => {
  it('skips insurance reports and Apple Store purchases', () => {
    expect(parseEmail({ from: 'noreply@fnx.co.il', subject: 'שם: ישראל ישראלי, ת.ז: 123456789, סוג מסמך: 702', text: 'מצורף דוח שנתי. 43,042.00 ש"ח', date: '2025-03-25' }, [], { hasPdf: true })).toBeNull()
    expect(parseEmail({ from: 'no_reply@email.apple.com', subject: 'Your receipt from Apple Fifth Avenue', text: 'Total ₪818.95', date: '2026-07-10' })).toBeNull()
    expect(parseEmail({ from: 'no_reply@email.apple.com', subject: 'Your receipt from Apple.', text: 'iCloud+ ₪11.90', date: '2026-07-10' })?.amount).toBe(1190)
  })
  it('hides ID numbers in titles', () => {
    expect(redactIds('שם: ישראל, ת.ז: 123456789')).toBe('שם: ישראל, ת.ז: •••')
  })
})

