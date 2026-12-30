import { describe, expect, it } from 'vitest'
import { fixReversedNumbers, readPdfBill } from './pdfBill'

describe('readPdfBill', () => {
  it('reads an amount that comes before its label', () => {
    const r = readPdfBill('פרטים\n431.99 סה"כ לתשלום )ש"ח(\nמספר קבלה 300\nשולם על ידי: ישראל')
    expect(r).toMatchObject({ amount: 43199, confidence: 'label', paid: true })
  })

  it('fixes numbers stored back to front and reads run-together labels', () => {
    const r = readPdfBill('צריכתחשמל01.222{\nסה"כחיוביםוזיכוייםלתקופתהחשבוןכוללמע"מ38.248{\n38.248\n{\nסה"כלתשלום\nתשלוםהחשבוןיבוצעבאמצעותחיובכרטיסאשראי קוט"ש')
    expect(r).toMatchObject({ amount: 24838, confidence: 'label', category: 'electricity', autopay: true })
  })

  it('guesses the period total when labels are unreadable', () => {
    const r = readPdfBill('~~ 1,301.10 ~ 8,049.30 ~ 1,301.10 ~ 47.55 ~ 8,049.30 ~ 1,301.10 ~ 8,049.30')
    expect(r).toMatchObject({ amount: 130110, confidence: 'guess' })
  })

  it('reads labels whose words come out reversed', () => {
    expect(readPdfBill('ũũŁ\nלתשלום בש״ח: 1,301.10 סה״כ\n1,237.60 ארנונה\nלתשלום בש״ח :8,049.30 סה״כ').amount).toBe(130110)
  })

  it('leaves dates alone', () => {
    expect(fixReversedNumbers('17.12.2026 ו-38.248')).toBe('17.12.2026 ו-248.38')
  })

  it('gives up when there is nothing to read', () => {
    expect(readPdfBill('~~ :: ~').confidence).toBe('none')
  })
})

describe('implausible amounts', () => {
  it('never takes a year.month date as the total', () => {
    const r = readPdfBill('תקופה 2024.06 תקופה 2024.06 סכום 186.40 מע"מ 186.40')
    expect(r.amount).toBe(18640)
  })
  it('skips agorot-sized numbers near the label', () => {
    expect(readPdfBill('סה"כ לתשלום 0.25 תעריף · 50.12 ש"ח').amount).toBe(5012)
  })
})

describe('credit notes', () => {
  it('reads a credit note and skips the VAT rate', () => {
    const r = readPdfBill('הודעת זיכוי - מקור 2026-700067371 חיובים וזיכויים שונים -0.60 סה"כ ללא מע"מ -0.11 -18.00 % מע"מ -0.71 סה"כ כולל מע"מ לתקופת חשבון')
    expect(r.credit).toBe(true)
    expect(r.amount).toBe(71)
  })
  it('never takes a percentage as the total of a bill', () => {
    expect(readPdfBill('18.00 % מע"מ סה"כ לתשלום 186.40').amount).toBe(18640)
  })
})

describe('home internet', () => {
  it('reads a bill with a router as internet', () => {
    expect(readPdfBill('פרטנר חשבונית חודשית שירותי אינטרנט נתב 110.00 סה"כ לתשלום').category).toBe('internet')
  })
})

