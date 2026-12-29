import type { ReactNode } from 'react'
import { Footer } from '../components/Footer'
import { Wordmark } from '../components/Logo'
import { useI18n } from '../lib/i18n'
import { BackLink } from './BackLink'
import { useMe } from '../lib/me'

const UPDATED = { he: 'עודכן ב-29 בדצמבר 2026', en: 'Updated December 29, 2026' }

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  const { lang } = useI18n()
  const { data: me } = useMe()
  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-6">
      {me ? <BackLink to="/more" /> : <Wordmark size={20} />}
      <h1 className="font-display mt-4 text-[30px] leading-tight font-semibold">{title}</h1>
      <p className="mb-6 text-sm text-muted">{UPDATED[lang]}</p>
      <div className="flex flex-col gap-5 text-[15px] leading-relaxed [&_h2]:mb-1 [&_h2]:text-[17px] [&_h2]:font-semibold [&_li]:ms-5 [&_li]:list-disc [&_a]:text-pine [&_a]:underline">{children}</div>
      <Footer />
    </div>
  )
}

export function Privacy() {
  const { lang } = useI18n()
  return lang === 'he' ? (
    <LegalShell title="מדיניות פרטיות">
      <p>Roof היא אפליקציה לניהול משק בית משותף. הדף הזה מסביר איזה מידע נאסף, למה, ומה אפשר לעשות איתו.</p>
      <section>
        <h2>מה נשמר</h2>
        <ul>
          <li>מחשבון Google: שם, כתובת מייל ותמונת פרופיל, כדי לזהות אתכם ולהציג אתכם לבני הבית.</li>
          <li>מה שאתם מזינים: חשבונות, הוצאות והכנסות קבועות, משימות, אירועים ותזכורות.</li>
          <li>מ-Gmail, רק אם חיברתם: מתוך מיילים שנראים כמו חשבון או קבלה נשמרים הספק, הסכום, התאריכים, נושא המייל והמזהה שלו (כדי לפתוח אותו ב-Gmail). תוכן המייל עצמו לא נשמר. נשמרת גם רשימת מזהים של מיילים שכבר נבדקו, כדי לא לבדוק אותם שוב.</li>
          <li>מיומן Google, רק אם חיברתם ורק מהיומנים שבחרתם: כותרת, זמן ומיקום של אירועים מ-30 יום אחורה ועד 4 חודשים קדימה. אם כיביתם שיתוף פרטים, או שהאירוע מסומן פרטי, נשמר רק שהזמן תפוס.</li>
          <li>אסימוני הגישה של Google נשמרים מוצפנים (AES-256-GCM) ומשמשים רק לסנכרון.</li>
        </ul>
      </section>
      <section>
        <h2>מי רואה את המידע</h2>
        <p>רק בני משק הבית שהזמנתם. אין פרסומות, המידע לא נמכר ולא מועבר לאף צד שלישי. המידע מאוחסן ב-Cloudflare, שמריצה את האפליקציה.</p>
      </section>
      <section>
        <h2>שימוש במידע מ-Google</h2>
        <p>
          השימוש של Roof במידע שמתקבל מ-Google API ובהעברתו לכל אפליקציה אחרת עומד ב-
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
            Google API Services User Data Policy
          </a>
          , כולל דרישות ה-Limited Use. המידע משמש רק כדי להציג לכם ולבני הבית את החשבונות והאירועים שלכם באפליקציה. הגישה היא לקריאה בלבד: Roof לא שולח מיילים ולא משנה אירועים. בני אדם לא קוראים את המידע, ואין בו שימוש לאימון מודלים.
        </p>
      </section>
      <section>
        <h2>עוגיות</h2>
        <p>יש עוגייה אחת להתחברות, ועוגייה זמנית אחת בזמן הכניסה עם Google. אין עוגיות של פרסום או מעקב. העדפות שפה ומראה נשמרות בדפדפן בלבד.</p>
      </section>
      <section>
        <h2>פידבק</h2>
        <p>פידבק נשמר בלי שם, בלי מייל ובלי מזהה משתמש.</p>
      </section>
      <section>
        <h2>מחיקה וניתוק</h2>
        <ul>
          <li>אפשר לנתק את Gmail או את היומן בכל רגע בהגדרות. ניתוק היומן מוחק את האירועים שסונכרנו ממנו.</li>
          <li>מחיקת החשבון בהגדרות מוחקת את המשתמש ואת האסימונים ומבטלת את הגישה ל-Google. אם אתם האחרונים במשק הבית, כל הנתונים שלו נמחקים.</li>
          <li>
            אפשר לבטל את הגישה גם ישירות ב-
            <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
              הגדרות חשבון Google
            </a>
            .
          </li>
        </ul>
      </section>
      <section>
        <h2>יצירת קשר</h2>
        <p>
          שאלות על פרטיות: דרך <a href="/feedback">עמוד הפידבק</a> או דרך <a href="https://tomerchermesh.com" target="_blank" rel="noopener noreferrer">tomerchermesh.com</a>.
        </p>
      </section>
    </LegalShell>
  ) : (
    <LegalShell title="Privacy policy">
      <p>Roof is an app for running a shared household. This page explains what it stores, why, and what you can do about it.</p>
      <section>
        <h2>What’s stored</h2>
        <ul>
          <li>From your Google account: name, email and profile picture, to identify you and show you to your household.</li>
          <li>What you enter: bills, fixed expenses and income, tasks, events and reminders.</li>
          <li>From Gmail, only if you connect it: for emails that look like a bill or receipt, the provider, amount, dates, subject and message id (to open it in Gmail). The email body itself is not stored. A list of ids of emails already checked is kept so they aren’t checked again.</li>
          <li>From Google Calendar, only if you connect it and only the calendars you pick: title, time and location of events from 30 days back to 4 months ahead. If you turn off sharing details, or an event is private, only the busy time is stored.</li>
          <li>Google access tokens are stored encrypted (AES-256-GCM) and used only to sync.</li>
        </ul>
      </section>
      <section>
        <h2>Who sees it</h2>
        <p>Only the household members you invite. There are no ads; your data is never sold or shared with third parties. It’s stored on Cloudflare, which runs the app.</p>
      </section>
      <section>
        <h2>Google user data</h2>
        <p>
          Roof’s use and transfer to any other app of information received from Google APIs will adhere to the{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. The data is used only to show you and your household your bills and events in the app. Access is read-only: Roof can’t send email or change events. No person reads it, and it isn’t used to train models.
        </p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>One cookie keeps you signed in, and one short-lived cookie is used while signing in with Google. No advertising or tracking cookies. Language and theme preferences stay in your browser.</p>
      </section>
      <section>
        <h2>Feedback</h2>
        <p>Feedback is stored with no name, email or user id.</p>
      </section>
      <section>
        <h2>Deleting and disconnecting</h2>
        <ul>
          <li>Disconnect Gmail or Calendar any time in Settings. Disconnecting Calendar deletes the events synced from it.</li>
          <li>Deleting your account in Settings deletes your user and tokens and revokes Google access. If you’re the last household member, all its data is deleted.</li>
          <li>
            You can also revoke access in your{' '}
            <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
              Google account settings
            </a>
            .
          </li>
        </ul>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          Privacy questions: through the <a href="/feedback">feedback page</a> or <a href="https://tomerchermesh.com" target="_blank" rel="noopener noreferrer">tomerchermesh.com</a>.
        </p>
      </section>
    </LegalShell>
  )
}

export function Terms() {
  const { lang } = useI18n()
  return lang === 'he' ? (
    <LegalShell title="תנאי שימוש">
      <p>השימוש ב-Roof חינמי ונועד לניהול משק בית פרטי.</p>
      <section>
        <h2>מה Roof עושה ומה לא</h2>
        <p>Roof מרכז מידע ומציג תובנות. הוא לא ייעוץ פיננסי, לא משלם חשבונות ולא מחליף את החשבון המקורי מהספק. סכומים ותאריכים שנמשכים מהמייל יכולים לפעמים להיות שגויים, אז כדאי לבדוק מול החשבון עצמו לפני תשלום.</p>
      </section>
      <section>
        <h2>האחריות שלכם</h2>
        <ul>
          <li>מזמינים למשק הבית רק אנשים שגרים איתכם ושאתם רוצים שיראו את המידע.</li>
          <li>שומרים על הגישה לחשבון Google שלכם.</li>
          <li>לא משתמשים ב-Roof לשום דבר בלתי חוקי או כדי לגשת למידע של אחרים.</li>
        </ul>
      </section>
      <section>
        <h2>זמינות</h2>
        <p>Roof ניתן כמו שהוא (as is), בלי התחייבות לזמינות רציפה. השירות יכול להשתנות או להיסגר. אם הוא ייסגר, תקבלו הודעה מראש כדי שתוכלו לשמור את מה שחשוב לכם.</p>
      </section>
      <section>
        <h2>קוד</h2>
        <p>כל הזכויות בקוד ובעיצוב שמורות (All rights reserved).</p>
      </section>
    </LegalShell>
  ) : (
    <LegalShell title="Terms of use">
      <p>Roof is free to use and meant for running a private household.</p>
      <section>
        <h2>What Roof does and doesn’t do</h2>
        <p>Roof brings information together and shows insights. It isn’t financial advice, doesn’t pay bills, and doesn’t replace the provider’s original bill. Amounts and dates read from email can occasionally be wrong, so check the bill itself before paying.</p>
      </section>
      <section>
        <h2>Your part</h2>
        <ul>
          <li>Invite only people you live with and want to see this information.</li>
          <li>Keep your Google account secure.</li>
          <li>Don’t use Roof for anything illegal or to access other people’s data.</li>
        </ul>
      </section>
      <section>
        <h2>Availability</h2>
        <p>Roof is provided as is, with no guarantee of uninterrupted service. It may change or shut down; if it does, you’ll get notice in advance so you can keep what matters to you.</p>
      </section>
      <section>
        <h2>Code</h2>
        <p>All rights reserved for the code and design.</p>
      </section>
    </LegalShell>
  )
}
