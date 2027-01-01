// Shopping: list kinds, aisles, and reading "2 חלב 3%" into a quantity and a name.

export const LIST_KINDS = ['grocery', 'pharm', 'home', 'other'] as const
export type ListKind = (typeof LIST_KINDS)[number]

export const AISLES = [
  'produce', 'dairy', 'bakery', 'meat', 'frozen', 'pantry', 'drinks', 'snacks', 'baby', 'hygiene', 'pharmacy', 'cleaning', 'home',
  'vitamins', 'firstaid', 'oral', 'cosmetics',
  'laundry', 'kitchen', 'electric', 'textile', 'tools', 'garden', 'storage',
  'other',
] as const
export type Aisle = (typeof AISLES)[number]

/** Each kind of list has its own departments, in the order you walk the store. */
export const AISLES_BY_KIND: Record<ListKind, readonly Aisle[]> = {
  grocery: ['produce', 'dairy', 'bakery', 'meat', 'frozen', 'pantry', 'drinks', 'snacks', 'baby', 'hygiene', 'pharmacy', 'cleaning', 'home', 'other'],
  pharm: ['pharmacy', 'vitamins', 'firstaid', 'hygiene', 'oral', 'cosmetics', 'baby', 'other'],
  home: ['cleaning', 'laundry', 'kitchen', 'storage', 'electric', 'textile', 'tools', 'garden', 'other'],
  other: ['other'],
}

export const aislesFor = (kind: ListKind) => AISLES_BY_KIND[kind] ?? AISLES_BY_KIND.grocery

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
  vitamins: { he: 'ויטמינים ותוספים', en: 'Vitamins & supplements' },
  firstaid: { he: 'עזרה ראשונה', en: 'First aid' },
  oral: { he: 'היגיינת הפה', en: 'Oral care' },
  cosmetics: { he: 'איפור ובישום', en: 'Makeup & fragrance' },
  laundry: { he: 'כביסה', en: 'Laundry' },
  kitchen: { he: 'כלי מטבח', en: 'Kitchenware' },
  electric: { he: 'חשמל ותאורה', en: 'Electrical & lighting' },
  textile: { he: 'טקסטיל', en: 'Linens & textiles' },
  tools: { he: 'כלי עבודה ותיקונים', en: 'Tools & repairs' },
  garden: { he: 'גינה ומרפסת', en: 'Garden & balcony' },
  storage: { he: 'אחסון וארגון', en: 'Storage' },
  other: { he: 'אחר', en: 'Other' },
}

// Words that place an item in an aisle. Checked in order, so more specific aisles come first.
// Only the aisles of the list's kind are tried.
const AISLE_WORDS: [Aisle, RegExp][] = [
  ['vitamins', /ויטמין|אומגה|מגנזיום|ברזל|סידן|תוסף|פרוביוטיק|vitamin|omega|magnesium|probiotic/i],
  ['firstaid', /פלסטר|תחבושת\s*אלסטית|(?:^|\s)גזה|מדחום|יוד|פולידין|אלכוהול\s*לחיטוי|חיטוי|משחה\s*לכוויות|plaster|bandage|thermometer/i],
  ['oral', /משחת\s*שיניים|מברשת\s*שיניים|חוט\s*דנטלי|מי\s*פה|toothpaste|toothbrush|floss|mouthwash/i],
  ['cosmetics', /איפור|מסקרה|שפתון|(?:^|\s)לק(?:\s|$)|בושם|אודם|פודרה|מייק\s*אפ|אייליינר|makeup|mascara|lipstick|perfume/i],
  ['laundry', /כביסה|מסיר\s*כתמים|אטבים|מתקן\s*ייבוש|סל\s*כביסה|laundry|stain/i],
  ['storage', /קופס(?:ת|אות)\s*אחסון|סלסל|ארגונית|קולבים|מדף|(?:^|\s)ווים?(?:\s|$)|storage|hanger|basket/i],
  ['kitchen', /(?:^|\s)סיר|מחבת|סכו"ם|סכו״ם|צלחות|כוסות|קרש\s*חיתוך|קופסאות\s*אוכל|(?:^|\s)מזלג|(?:^|\s)כפות|כפיות|קערה|קערות|מסננת|קומקום|פומפייה|תבנית|pan|pot|plates|cutlery|mug/i],
  ['electric', /נורה|נורות|סוללות|כבל|מטען|מפצל|מאריך|מנורה|שקע|battery|bulb|charger|cable/i],
  ['textile', /מגבת|מגבות(?!\s*נייר)|מצעים|סדין|ציפית|כרית|שמיכה|וילון|שטיח|(?:^|\s)מפה|towel|sheets|pillow|blanket|curtain/i],
  ['tools', /מברג|פטיש|ברגים|דיבל|מקדחה|(?:^|\s)דבק|סיליקון|(?:^|\s)צבע|סרט\s*(?:הדבקה|בידוד|דביק)|מטר\s*מתקפל|פלייר|screwdriver|hammer|screws|glue|tape|paint/i],
  ['garden', /עציץ|אדמה\s*לעציצים|(?:^|\s)אדמה|דשן|זרעים|השקיה|צמח|שתיל|plant|soil|seeds|fertilizer/i],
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

/** The aisle an item belongs in, by its name and the kind of list it's on. */
export function aisleFor(name: string, kind: ListKind = 'grocery'): Aisle {
  const allowed = aislesFor(kind)
  return AISLE_WORDS.find(([a, re]) => allowed.includes(a) && re.test(name))?.[0] ?? 'other'
}

/** The item's stored aisle if it belongs to this kind of list, otherwise a fresh guess. */
export const aisleOn = (item: { name: string; aisle: Aisle }, kind: ListKind): Aisle => (aislesFor(kind).includes(item.aisle) ? item.aisle : aisleFor(item.name, kind))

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
