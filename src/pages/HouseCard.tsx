import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react'
import qrcode from 'qrcode-generator'
import { TbBrandWhatsapp, TbCopy, TbEye, TbEyeOff, TbPhone, TbPlus, TbQrcode } from 'react-icons/tb'
import { daysBetween } from '../../shared/dates'
import type { ContactRole, HouseAppliance, HouseCard as Card_, HouseContact, HouseInfo, HouseNumber } from '../../shared/types'
import { BackLink } from './BackLink'
import { HashArt, PersonArt, PinArt, PlugArt, WifiArt } from '../components/ListIcons'
import { Sheet } from '../components/Sheet'
import { Button, Card, ErrorState, Field, IconButton, Input, PageHeader, Select, Spinner, Textarea } from '../components/ui'
import { api, invalidate, useQuery } from '../lib/api'
import { cn } from '../lib/cn'
import { ask } from '../lib/confirm'
import { localToday, shortDate } from '../lib/format'
import { useI18n } from '../lib/i18n'

const ROLES: ContactRole[] = ['landlord', 'committee', 'plumber', 'electrician', 'locksmith', 'handyman', 'emergency', 'other']
const KEY = '/house'

/** Israeli local numbers become international for WhatsApp links: 050-1234567 → 972501234567 */
const waNumber = (phone: string) => {
  const d = phone.replace(/\D/g, '')
  return d.startsWith('0') ? `972${d.slice(1)}` : d
}

function copy(text: string) {
  void navigator.clipboard?.writeText(text)
  navigator.vibrate?.(8)
}

function Secret({ value, label }: { value: string; label: string }) {
  const { t } = useI18n()
  const [shown, setShown] = useState(false)
  return (
    <span className="flex items-center gap-1">
      <span dir="ltr" className={cn('font-mono text-[15px]', !shown && 'tracking-widest')}>
        {shown ? value : '•'.repeat(Math.min(10, value.length))}
      </span>
      <IconButton label={shown ? t('house.hide', { what: label }) : t('house.show', { what: label })} onClick={() => setShown((v) => !v)}>
        {shown ? <TbEyeOff size={18} /> : <TbEye size={18} />}
      </IconButton>
      <IconButton label={t('house.copy', { what: label })} onClick={() => copy(value)}>
        <TbCopy size={18} />
      </IconButton>
    </span>
  )
}

function Section({ art: Art, title, action, children }: { art: (p: { size?: number }) => ReactElement; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" className="!p-0">
      <div className="flex min-h-14 items-center gap-3 px-4">
        <Art size={28} />
        <h2 className="font-display flex-1 text-[17px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

type Editing =
  | { kind: 'info' }
  | { kind: 'contact'; item?: HouseContact }
  | { kind: 'number'; item?: HouseNumber; preset?: { label: string; value: string } }
  | { kind: 'appliance'; item?: HouseAppliance }
  | { kind: 'qr' }

export function HouseCard() {
  const { t, lang } = useI18n()
  const { data, error, loading, refresh } = useQuery<Card_>(KEY)
  const [editing, setEditing] = useState<Editing | null>(null)
  const today = localToday()

  if (loading) return <Spinner label={t('common.loading')} />
  if (error || !data) return <ErrorState onRetry={refresh} />
  const { info } = data
  const close = () => {
    setEditing(null)
    invalidate(KEY)
  }
  const add = (label: string, onClick: () => void) => (
    <IconButton label={label} onClick={onClick} className="bg-sunken">
      <TbPlus size={18} />
    </IconButton>
  )

  return (
    <div className="flex flex-col gap-3">
      <div>
        <BackLink />
        <PageHeader title={t('house.title')} />
      </div>

      <Section art={WifiArt} title="Wi-Fi" action={<Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={() => setEditing({ kind: 'info' })}>{t('common.edit')}</Button>}>
        {info.wifiName ? (
          <div className="flex items-center gap-3 border-t border-line px-4 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" dir="auto">{info.wifiName}</p>
              {info.wifiPassword && <Secret value={info.wifiPassword} label={t('house.wifiPassword')} />}
            </div>
            <IconButton label={t('house.qr')} onClick={() => setEditing({ kind: 'qr' })} className="bg-sky">
              <TbQrcode size={22} />
            </IconButton>
          </div>
        ) : (
          <Empty onClick={() => setEditing({ kind: 'info' })}>{t('house.wifiEmpty')}</Empty>
        )}
      </Section>

      <Section art={PinArt} title={t('house.details')} action={<Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={() => setEditing({ kind: 'info' })}>{t('common.edit')}</Button>}>
        {info.address || info.gateCode || info.parking || info.notes ? (
          <dl className="divide-y divide-line border-t border-line">
            {info.address && <Row label={t('house.address')}>{info.address}</Row>}
            {info.gateCode && (
              <Row label={t('house.gateCode')}>
                <Secret value={info.gateCode} label={t('house.gateCode')} />
              </Row>
            )}
            {info.parking && <Row label={t('house.parking')}>{info.parking}</Row>}
            {info.notes && <Row label={t('house.notes')}>{info.notes}</Row>}
          </dl>
        ) : (
          <Empty onClick={() => setEditing({ kind: 'info' })}>{t('house.detailsEmpty')}</Empty>
        )}
      </Section>

      <Section art={PersonArt} title={t('house.contacts')} action={add(t('house.addContact'), () => setEditing({ kind: 'contact' }))}>
        {data.contacts.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {data.contacts.map((c) => (
              <li key={c.id} className="flex min-h-14 items-center gap-2 px-4">
                <button type="button" onClick={() => setEditing({ kind: 'contact', item: c })} className="min-w-0 flex-1 py-2 text-start">
                  <p className="truncate text-[15px] font-medium">{c.name}</p>
                  <p className="truncate text-xs text-muted">{[t(`house.role.${c.role}`), c.note].filter(Boolean).join(' · ')}</p>
                </button>
                {c.phone && (
                  <>
                    <a href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={t('house.whatsapp', { name: c.name })} className="flex size-11 items-center justify-center rounded-full bg-pine-tint text-pine">
                      <TbBrandWhatsapp size={20} />
                    </a>
                    <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} aria-label={t('house.call', { name: c.name })} className="flex size-11 items-center justify-center rounded-full bg-apricot-tint text-apricot-ink">
                      <TbPhone size={20} />
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty onClick={() => setEditing({ kind: 'contact' })}>{t('house.contactsEmpty')}</Empty>
        )}
      </Section>

      <Section art={HashArt} title={t('house.numbers')} action={add(t('house.addNumber'), () => setEditing({ kind: 'number' }))}>
        {(data.numbers.length > 0 || data.suggestions.length > 0) && (
          <ul className="divide-y divide-line border-t border-line">
            {data.numbers.map((n) => (
              <li key={n.id} className="flex min-h-12 items-center gap-2 px-4">
                <button type="button" onClick={() => setEditing({ kind: 'number', item: n })} className="min-w-0 flex-1 py-2 text-start">
                  <p className="truncate text-xs text-muted">{n.label}</p>
                  <p dir="ltr" className="truncate text-start font-mono text-[15px]">{n.value}</p>
                </button>
                <IconButton label={t('house.copy', { what: n.label })} onClick={() => copy(n.value)}>
                  <TbCopy size={18} />
                </IconButton>
              </li>
            ))}
            {data.suggestions.map((s) => (
              <li key={s.value} className="flex min-h-12 items-center gap-2 bg-butter/40 px-4">
                <div className="min-w-0 flex-1 py-2">
                  <p className="truncate text-xs text-muted">{t('house.fromBills')} · {s.label}</p>
                  <p dir="ltr" className="truncate text-start font-mono text-[15px]">{s.value}</p>
                </div>
                <Button variant="secondary" className="min-h-9 px-3 text-sm" onClick={() => setEditing({ kind: 'number', preset: s })}>
                  {t('common.add')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {!data.numbers.length && !data.suggestions.length && <Empty onClick={() => setEditing({ kind: 'number' })}>{t('house.numbersEmpty')}</Empty>}
      </Section>

      <Section art={PlugArt} title={t('house.appliances')} action={add(t('house.addAppliance'), () => setEditing({ kind: 'appliance' }))}>
        {data.appliances.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {data.appliances.map((a) => {
              const left = a.warrantyUntil ? daysBetween(today, a.warrantyUntil) : null
              return (
                <li key={a.id}>
                  <button type="button" onClick={() => setEditing({ kind: 'appliance', item: a })} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{a.name}</p>
                      <p className="truncate text-xs text-muted">{[a.model, a.boughtOn && t('house.bought', { date: shortDate(a.boughtOn, lang, t) })].filter(Boolean).join(' · ')}</p>
                    </div>
                    {left !== null && (
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs', left < 0 ? 'bg-sunken text-muted' : left <= 60 ? 'bg-butter text-warning' : 'bg-pine-tint text-pine')}>
                        {left < 0 ? t('house.warrantyOver') : t('house.warrantyLeft', { date: shortDate(a.warrantyUntil as string, lang, t) })}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty onClick={() => setEditing({ kind: 'appliance' })}>{t('house.appliancesEmpty')}</Empty>
        )}
      </Section>

      <Sheet open={editing?.kind === 'qr'} onClose={() => setEditing(null)} title={info.wifiName ?? 'Wi-Fi'}>
        {info.wifiName && <WifiQr name={info.wifiName} password={info.wifiPassword} />}
      </Sheet>
      <Sheet open={editing?.kind === 'info'} onClose={() => setEditing(null)} title={t('house.editInfo')}>
        {editing?.kind === 'info' && <InfoForm info={info} onDone={close} />}
      </Sheet>
      <Sheet open={editing?.kind === 'contact'} onClose={() => setEditing(null)} title={editing?.kind === 'contact' && editing.item ? editing.item.name : t('house.addContact')}>
        {editing?.kind === 'contact' && <ContactForm item={editing.item} onDone={close} />}
      </Sheet>
      <Sheet open={editing?.kind === 'number'} onClose={() => setEditing(null)} title={editing?.kind === 'number' && editing.item ? editing.item.label : t('house.addNumber')}>
        {editing?.kind === 'number' && <NumberForm item={editing.item} preset={editing.preset} onDone={close} />}
      </Sheet>
      <Sheet open={editing?.kind === 'appliance'} onClose={() => setEditing(null)} title={editing?.kind === 'appliance' && editing.item ? editing.item.name : t('house.addAppliance')}>
        {editing?.kind === 'appliance' && <ApplianceForm item={editing.item} onDone={close} />}
      </Sheet>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3 px-4 py-1.5">
      <dt className="w-24 shrink-0 text-xs text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-[15px]">{children}</dd>
    </div>
  )
}

function Empty({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="block w-full border-t border-line px-4 py-3 text-start text-sm text-muted">
      {children}
    </button>
  )
}

function WifiQr({ name, password }: { name: string; password: string | null }) {
  const { t } = useI18n()
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1')
  const qr = qrcode(0, 'M')
  qr.addData(`WIFI:T:${password ? 'WPA' : 'nopass'};S:${esc(name)};${password ? `P:${esc(password)};` : ''};`)
  qr.make()
  const n = qr.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c},${r}h1v1h-1z`
  return (
    <div className="flex flex-col items-center gap-3 pb-6">
      <div className="rounded-[24px] bg-white p-4">
        <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} width="220" height="220" role="img" aria-label={t('house.qr')} shapeRendering="crispEdges">
          <path d={d} fill="#2b3a35" />
        </svg>
      </div>
      <p className="text-center text-sm text-muted">{t('house.qrHint')}</p>
    </div>
  )
}

function useSave(onDone: () => void) {
  const [pending, setPending] = useState(false)
  const run = async (fn: () => Promise<unknown>) => {
    setPending(true)
    try {
      await fn()
      onDone()
    } finally {
      setPending(false)
    }
  }
  return { pending, run }
}

function Actions({ pending, onDelete }: { pending: boolean; onDelete?: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex gap-2">
      <Button type="submit" className="flex-1" disabled={pending}>
        {t('common.save')}
      </Button>
      {onDelete && (
        <Button type="button" variant="danger" onClick={onDelete}>
          {t('common.delete')}
        </Button>
      )}
    </div>
  )
}

const confirmDelete = (t: ReturnType<typeof useI18n>['t']) => ask({ title: t('confirm.delete.title'), body: t('confirm.delete.body'), confirmLabel: t('common.delete') })

function InfoForm({ info, onDone }: { info: HouseInfo; onDone: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState(info)
  const set = (k: keyof HouseInfo) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const { pending, run } = useSave(onDone)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(() => api('/house/info', { method: 'PUT', body: f }))
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pb-6">
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('house.wifiName')} htmlFor="h-wn">
          <Input id="h-wn" dir="auto" value={f.wifiName ?? ''} onChange={set('wifiName')} autoComplete="off" />
        </Field>
        <Field label={t('house.wifiPassword')} htmlFor="h-wp">
          <Input id="h-wp" dir="ltr" value={f.wifiPassword ?? ''} onChange={set('wifiPassword')} autoComplete="off" />
        </Field>
      </div>
      <Field label={t('house.address')} htmlFor="h-ad">
        <Input id="h-ad" value={f.address ?? ''} onChange={set('address')} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('house.gateCode')} htmlFor="h-gc">
          <Input id="h-gc" dir="ltr" value={f.gateCode ?? ''} onChange={set('gateCode')} autoComplete="off" />
        </Field>
        <Field label={t('house.parking')} htmlFor="h-pk">
          <Input id="h-pk" value={f.parking ?? ''} onChange={set('parking')} />
        </Field>
      </div>
      <Field label={`${t('house.notes')} · ${t('common.optional')}`} htmlFor="h-nt" hint={t('house.notesHint')}>
        <Textarea id="h-nt" value={f.notes ?? ''} onChange={set('notes')} />
      </Field>
      <p className="text-xs text-muted">{t('house.encrypted')}</p>
      <Actions pending={pending} />
    </form>
  )
}

function ContactForm({ item, onDone }: { item?: HouseContact; onDone: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState({ role: item?.role ?? 'plumber', name: item?.name ?? '', phone: item?.phone ?? '', note: item?.note ?? '' })
  const { pending, run } = useSave(onDone)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(() => api(item ? `/house/contacts/${item.id}` : '/house/contacts', { method: item ? 'PUT' : 'POST', body: f }))
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pb-6">
      <Field label={t('house.role')} htmlFor="c-role">
        <Select id="c-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as ContactRole })}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`house.role.${r}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('house.name')} htmlFor="c-name">
        <Input id="c-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
      </Field>
      <Field label={t('house.phone')} htmlFor="c-phone">
        <Input id="c-phone" dir="ltr" type="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
      </Field>
      <Field label={`${t('house.notes')} · ${t('common.optional')}`} htmlFor="c-note">
        <Input id="c-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </Field>
      <Actions pending={pending} onDelete={item ? async () => { if (await confirmDelete(t)) void run(() => api(`/house/contacts/${item.id}`, { method: 'DELETE' })) } : undefined} />
    </form>
  )
}

function NumberForm({ item, preset, onDone }: { item?: HouseNumber; preset?: { label: string; value: string }; onDone: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState({ label: item?.label ?? preset?.label ?? '', value: item?.value ?? preset?.value ?? '' })
  const { pending, run } = useSave(onDone)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(() => api(item ? `/house/numbers/${item.id}` : '/house/numbers', { method: item ? 'PUT' : 'POST', body: f }))
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pb-6">
      <Field label={t('house.numberLabel')} htmlFor="n-label" hint={t('house.numberHint')}>
        <Input id="n-label" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} required />
      </Field>
      <Field label={t('house.numberValue')} htmlFor="n-value">
        <Input id="n-value" dir="ltr" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} required />
      </Field>
      <Actions pending={pending} onDelete={item ? async () => { if (await confirmDelete(t)) void run(() => api(`/house/numbers/${item.id}`, { method: 'DELETE' })) } : undefined} />
    </form>
  )
}

function ApplianceForm({ item, onDone }: { item?: HouseAppliance; onDone: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState({ name: item?.name ?? '', model: item?.model ?? '', boughtOn: item?.boughtOn ?? '', warrantyUntil: item?.warrantyUntil ?? '', note: item?.note ?? '' })
  const { pending, run } = useSave(onDone)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(() => api(item ? `/house/appliances/${item.id}` : '/house/appliances', { method: item ? 'PUT' : 'POST', body: f }))
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pb-6">
      <Field label={t('house.applianceName')} htmlFor="a-name" hint={t('house.applianceHint')}>
        <Input id="a-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
      </Field>
      <Field label={`${t('house.model')} · ${t('common.optional')}`} htmlFor="a-model">
        <Input id="a-model" dir="auto" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('house.boughtOn')} htmlFor="a-bought">
          <Input id="a-bought" type="date" value={f.boughtOn} onChange={(e) => setF({ ...f, boughtOn: e.target.value })} />
        </Field>
        <Field label={t('house.warrantyUntil')} htmlFor="a-war">
          <Input id="a-war" type="date" value={f.warrantyUntil} onChange={(e) => setF({ ...f, warrantyUntil: e.target.value })} />
        </Field>
      </div>
      <Field label={`${t('house.notes')} · ${t('common.optional')}`} htmlFor="a-note">
        <Input id="a-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </Field>
      <Actions pending={pending} onDelete={item ? async () => { if (await confirmDelete(t)) void run(() => api(`/house/appliances/${item.id}`, { method: 'DELETE' })) } : undefined} />
    </form>
  )
}
