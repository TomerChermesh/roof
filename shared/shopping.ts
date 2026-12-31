// Shopping: list kinds, aisles, and reading "2 חלב 3%" into a quantity and a name.

export const LIST_KINDS = ['grocery', 'pharm', 'home', 'other'] as const
export type ListKind = (typeof LIST_KINDS)[number]

export const AISLES = ['produce', 'dairy', 'bakery', 'meat', 'frozen', 'pantry', 'drinks', 'snacks', 'baby', 'hygiene', 'pharmacy', 'cleaning', 'home', 'other'] as const
export type Aisle = (typeof AISLES)[number]

export const AISLE_LABELS: Record<Aisle, { he: string; en: string }> = {
  produce: { he: 'פירות וירקות', en: 'Fruit & veg' },
  dairy: { he: 'מוצרי חלב וביצים', en: 'Dairy & eggs' },
  bakery: { he: 'לחם ומאפים', en: 'Bakery' },
  meat: { he: 'בשר, עוף ודגים', en: 'Meat & fish' },
  frozen: { he: 'קפואים', en: 'Frozen' },
  pantry: { he: 'מזווה', en: 'Pantry' },
  drinks: { he: 'שתייה', en: 'Drinks' },
  snacks: { he: 'חטיפים ומתוקים', en: 'Snacks & sweets' },
  baby: { he: 'תינוקות', en: 'Baby' },
  hygiene: { he: 'טיפוח והיגיינה', en: 'Personal care' },
  pharmacy: { he: 'תרופות', en: 'Medicine' },
  cleaning: { he: 'ניקיון', en: 'Cleaning' },
  home: { he: 'לבית', en: 'Home' },
  other: { he: 'אחר', en: 'Other' },
}

// Words that place an item in an aisle. Checked in order, so more specific aisles come first.
const AISLE_WORDS: [Aisle, RegExp][] = [
  ['baby', /חיתול|מטרנה|סימילאק|מגבונ|מוצץ|בקבוק\s*לתינוק|דייסה|diaper|wipes|formula/i],
  ['pharmacy', /אקמול|נורופן|אדוויל|תרופ|ויטמין|פלסטר|סירופ|טיפות|אנטיביוטיקה|מדחום|paracetamol|vitamin|ibuprofen/i],
  ['hygiene', /שמפו|מרכך|סבון\s*(?:גוף|ידיים)|משחת\s*שיניים|מברשת\s*שיניים|דאודורנט|תחבושות|טמפון|קרם|גילוח|סכין\s*גילוח|צמר\s*גפן|מקלוני\s*אוזניים|shampoo|toothpaste|deodorant/i],
  ['cleaning', /אקונומיקה|נוזל\s*כלים|סבון\s*כלים|טבליות\s*למדיח|מרכך\s*כביסה|אבקת\s*כביסה|ג׳ל\s*כביסה|ג'ל\s*כביסה|ספוג|שקיות\s*זבל|נייר\s*טואלט|נייר\s*סופג|מגבות\s*נייר|מטליות|ווייפס|מנקה|bleach|detergent|sponge|toilet\s*paper/i],
  ['home', /נורה|סוללות|נייר\s*כסף|ניילון\s*נצמד|שקיות\s*אוכל|תבנית|מנורה|כבל|מטען|battery|bulb|foil/i],
  ['frozen', /קפוא|גלידה|שניצל\s*תירס|אפונה\s*קפואה|בצק\s*עלים|פיצה\s*קפואה|ice\s*cream|frozen/i],
  ['dairy', /חלב|גבינ|קוטג|יוגורט|(?:^|\s)לבן(?:\s|$)|שמנת|חמאה|ביצים|ביצה|מעדן|פודינג|לאבנה|צפתית|בולגרית|מוצרלה|milk|cheese|yogurt|butter|eggs?|cream/i],
  ['bakery', /לחם|פיתה|פיתות|לחמני|באגט|חלה|טורטיה|קרואסון|עוגה|bread|pita|bagel|croissant/i],
  ['meat', /עוף|חזה|שניצל|כרעיים|בשר|טחון|סטייק|נקניק|קבב|המבורגר|(?:^|\s)דג(?:ים)?(?:\s|$)|סלמון|טונה\s*טרייה|chicken|beef|meat|fish|salmon/i],
  ['produce', /עגבני|מלפפו|בצל|שום|תפוח|בננ|תפוז|לימון|אבוקדו|גזר|חסה|פלפל|תות|ענבים|אבטיח|מלון|פטרוזיליה|כוסברה|שמיר|נענע|קישוא|חציל|ברוקולי|כרובית|תרד|פטריות|בטטה|תפו"א|תפוחי\s*אדמה|אגס|שזיף|אפרסק|מנגו|קיווי|tomato|cucumber|onion|garlic|apple|banana|lemon|avocado|carrot|lettuce|pepper/i],
  ['drinks', /(?:^|\s)(?:מים|סודה|יין|תה)(?:\s|$)|מים\s*מינרליים|קולה|מיץ|בירה|קפה|שוקו|נקטר|water|juice|coke|beer|wine|coffee|tea/i],
  ['snacks', /במבה|ביסלי|שוקולד|עוגיות|חטיף|ופל|סוכריות|צ׳יפס|צ'יפס|פופקורן|גומי|chocolate|cookies|chips|snack|candy/i],
  ['pantry', /אורז|פסטה|ספגטי|קמח|סוכר|מלח|שמן|רסק|טונה|תירס|חומוס|טחינה|דבש|ריבה|ממרח|קורנפלקס|דגני|קוואקר|עדשים|פתיתים|קוסקוס|תבלין|פפריקה|כמון|רוטב|קטשופ|מיונז|חרדל|זיתים|שימורי|rice|pasta|flour|sugar|salt|oil|sauce|cereal|honey/i],
]

/** The aisle an item belongs in, by its name. */
export function aisleFor(name: string): Aisle {
  return AISLE_WORDS.find(([, re]) => re.test(name))?.[0] ?? 'other'
}

/** "2 חלב 3%" → qty "2", name "חלב 3%". "חלב 3%" stays whole. "x3" or "×3" at the end counts too. */
export function parseItem(raw: string): { name: string; qty: string | null } {
  const s = raw.trim().replace(/\s+/g, ' ')
  const lead = s.match(/^(\d+(?:[.,]\d+)?)\s*(יח['׳]?|ק["״]?ג|גרם|ליטר|kg|g|l|x|×)?\s+(.+)$/i)
  if (lead) return { qty: [lead[1], lead[2]].filter(Boolean).join(' '), name: lead[3] }
  const tail = s.match(/^(.+?)\s*[x×]\s*(\d+)$/i)
  if (tail) return { qty: tail[2], name: tail[1] }
  return { name: s, qty: null }
}

/** One key per item name, so "חלב" and " חלב " count as the same thing in history. */
export const nameKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')
