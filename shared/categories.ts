// Bill categories and the Israeli providers Roof recognizes in receipts and bills from email.

export const CATEGORIES = [
  'electricity',
  'water',
  'gas',
  'arnona',
  'internet',
  'phone',
  'cloud',
  'rent',
  'insurance',
  'committee',
  'other',
] as const

export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, { he: string; en: string }> = {
  electricity: { he: 'חשמל', en: 'Electricity' },
  water: { he: 'מים', en: 'Water' },
  gas: { he: 'גז', en: 'Gas' },
  arnona: { he: 'ארנונה', en: 'Arnona' },
  internet: { he: 'אינטרנט וטלוויזיה', en: 'Internet & TV' },
  phone: { he: 'טלפונים', en: 'Phones' },
  cloud: { he: 'ענן ומנויים', en: 'Cloud & subscriptions' },
  rent: { he: 'שכר דירה / משכנתא', en: 'Rent / mortgage' },
  insurance: { he: 'ביטוחים', en: 'Insurance' },
  committee: { he: 'ועד בית', en: 'Building committee' },
  other: { he: 'אחר', en: 'Other' },
}

/** How often a category's bill usually arrives in Israel, used for new fixed expenses. */
export const DEFAULT_FREQUENCY: Record<Category, Frequency> = {
  electricity: 'bimonthly',
  water: 'bimonthly',
  gas: 'bimonthly',
  arnona: 'bimonthly',
  internet: 'monthly',
  phone: 'monthly',
  cloud: 'monthly',
  rent: 'monthly',
  insurance: 'monthly',
  committee: 'monthly',
  other: 'monthly',
}

export type Frequency = 'monthly' | 'bimonthly' | 'yearly'

export interface Provider {
  id: string
  he: string
  en: string
  category: Category
  /** Sender domains (matched as the end of the address domain). */
  domains: string[]
  /** Words in the sender name or subject. */
  keywords: string[]
}

export const PROVIDERS: Provider[] = [
  { id: 'iec', he: 'חברת החשמל', en: 'Israel Electric', category: 'electricity', domains: ['iec.co.il'], keywords: ['חברת החשמל', 'חשבון חשמל'] },
  { id: 'electra-power', he: 'אלקטרה פאוור', en: 'Electra Power', category: 'electricity', domains: ['electra-power.co.il'], keywords: ['אלקטרה פאוור'] },
  { id: 'cellcom-energy', he: 'סלקום אנרגיה', en: 'Cellcom Energy', category: 'electricity', domains: ['cellcom-energy.co.il'], keywords: ['סלקום אנרגיה'] },
  { id: 'water', he: 'תאגיד המים', en: 'Water utility', category: 'water', domains: ['meyavivim.co.il', 'hagihon.co.il', 'mei-ramat-gan.co.il', 'meisheva.co.il', 'mniv.co.il', 'meicarmel.co.il', 'mei-netanya.co.il', 'einafek.co.il', 'mei-raanana.co.il', 'meyhrz.co.il', 'mei-modiin.co.il', 'palgey-maim.co.il', 'mayawater.co.il'], keywords: ['תאגיד המים', 'מי אביבים', 'הגיחון', 'מי רמת גן', 'מי שבע', 'מניב ראשון', 'מי כרמל', 'מי נתניה', 'עין אפק', 'מי רעננה', 'מי הרצליה', 'מי הוד השרון', 'פלגי מוצקין', 'חשבון מים', 'חשבון המים'] },
  { id: 'arnona', he: 'הרשות המקומית', en: 'Municipality', category: 'arnona', domains: ['muni.il', 'tel-aviv.gov.il', 'citypay.co.il', 'mast.co.il', 'cityin.co.il', 'hod-hasharon-mail.org.il', 'orda.co.il', 'mgrp.co.il'], keywords: ['ארנונה', 'עיריית', 'מועצה מקומית', 'מועצה אזורית'] },
  { id: 'paybill', he: 'תשלום לרשות המקומית', en: 'Municipal payment', category: 'arnona', domains: ['milgam.co.il', 'paybill.co.il'], keywords: [] },
  { id: 'committee', he: 'ועד הבית', en: 'Building committee', category: 'committee', domains: ['build-app.co.il', 'iyuvalim.co.il'], keywords: ['ועד הבית', 'דמי ועד', 'דמי וועד', 'ועד בית'] },
  { id: 'supergas', he: 'סופרגז', en: 'Supergas', category: 'gas', domains: ['supergas.co.il'], keywords: ['סופרגז'] },
  { id: 'amisragas', he: 'אמישראגז', en: 'Amisragas', category: 'gas', domains: ['amisragas.co.il'], keywords: ['אמישראגז'] },
  { id: 'pazgas', he: 'פזגז', en: 'Pazgas', category: 'gas', domains: ['pazgas.co.il'], keywords: ['פזגז'] },
  { id: 'dorgas', he: 'דור אלון גז', en: 'Dor Alon Gas', category: 'gas', domains: ['doralon.co.il'], keywords: ['דור גז', 'דור אלון גז'] },
  { id: 'bezeq', he: 'בזק', en: 'Bezeq', category: 'internet', domains: ['bezeq.co.il', 'bezeqint.net', 'bezeqint.co.il'], keywords: ['בזק'] },
  { id: 'hot', he: 'HOT', en: 'HOT', category: 'internet', domains: ['hot.net.il'], keywords: ['הוט נט', 'HOT'] },
  { id: 'yes', he: 'yes', en: 'yes', category: 'internet', domains: ['yes.co.il'], keywords: ['יס'] },
  { id: 'netvision', he: '013 נטוויז׳ן', en: '013 Netvision', category: 'internet', domains: ['013netvision.co.il', 'netvision.net.il'], keywords: ['נטוויז'] },
  { id: 'partner', he: 'פרטנר', en: 'Partner', category: 'phone', domains: ['partner.co.il', 'partner.net.il', '012.net'], keywords: ['פרטנר', 'Partner Power'] },
  { id: 'cellcom', he: 'סלקום', en: 'Cellcom', category: 'phone', domains: ['cellcom.co.il'], keywords: ['סלקום'] },
  { id: 'pelephone', he: 'פלאפון', en: 'Pelephone', category: 'phone', domains: ['pelephone.co.il'], keywords: ['פלאפון'] },
  { id: 'hotmobile', he: 'הוט מובייל', en: 'HOT mobile', category: 'phone', domains: ['hotmobile.co.il'], keywords: ['הוט מובייל'] },
  { id: 'golan', he: 'גולן טלקום', en: 'Golan Telecom', category: 'phone', domains: ['golantelecom.co.il'], keywords: ['גולן טלקום'] },
  { id: '019', he: '019 מובייל', en: '019 Mobile', category: 'phone', domains: ['019mobile.co.il', '019.co.il'], keywords: ['019'] },
  { id: 'google', he: 'Google', en: 'Google', category: 'cloud', domains: ['google.com'], keywords: ['Google One', 'Google Play', 'YouTube Premium'] },
  { id: 'apple', he: 'Apple', en: 'Apple', category: 'cloud', domains: ['apple.com', 'email.apple.com'], keywords: ['iCloud', 'Apple'] },
  { id: 'microsoft', he: 'Microsoft', en: 'Microsoft', category: 'cloud', domains: ['microsoft.com'], keywords: ['Microsoft 365'] },
  { id: 'dropbox', he: 'Dropbox', en: 'Dropbox', category: 'cloud', domains: ['dropbox.com', 'dropboxmail.com'], keywords: ['Dropbox'] },
  { id: 'netflix', he: 'Netflix', en: 'Netflix', category: 'cloud', domains: ['netflix.com'], keywords: ['Netflix'] },
  { id: 'spotify', he: 'Spotify', en: 'Spotify', category: 'cloud', domains: ['spotify.com'], keywords: ['Spotify'] },
  { id: 'disney', he: 'Disney+', en: 'Disney+', category: 'cloud', domains: ['disneyplus.com'], keywords: ['Disney+'] },
]

/** Words that mark an email as a bill or receipt even from an unknown sender. */
export const BILL_SUBJECT_WORDS = [
  'חשבונית',
  'קבלה',
  'חשבון חודשי',
  'חשבון לתקופה',
  'דרישת תשלום',
  'invoice',
  'receipt',
  'your bill',
]
