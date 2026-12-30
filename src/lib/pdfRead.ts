// Loaded on demand: reads a bill PDF in the browser, so the server stays light.
import { extractText, getDocumentProxy } from 'unpdf'
import { readPdfBill, type PdfBill } from '../../shared/pdfBill'

export async function readBillPdf(bytes: ArrayBuffer): Promise<PdfBill> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes))
  const { text } = await extractText(pdf, { mergePages: true })
  return readPdfBill(text)
}
