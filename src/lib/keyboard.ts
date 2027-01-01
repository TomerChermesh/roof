// Keeps the app laid out around the phone keyboard instead of under it.
//
// The on-screen keyboard belongs to the phone: a web app can't draw its own
// keyboard for Hebrew text. What it can do is know where the keyboard is.
// - `--kb` on <html> is the keyboard's height, and `--vvh` the visible height.
//   Sheets sit on top of the keyboard and shrink to the space that's left.
// - `kb-open` on <html> hides the bottom bar and the add button while typing.
// - The focused field is scrolled to the middle of what's still visible.
// - Enter moves to the next field, and on the last field it submits,
//   with the keyboard's action key labelled to match ("next" / "done").

const FIELDS = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
const TYPING = /^(text|search|tel|url|email|number|password|)$/

const isTextField = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement =>
  !!el && ((el instanceof HTMLInputElement && TYPING.test(el.type)) || el instanceof HTMLTextAreaElement)

function fieldsOf(form: HTMLFormElement) {
  return [...form.querySelectorAll<HTMLElement>(FIELDS)].filter((el) => el.offsetParent !== null)
}

/** Label every text field's action key: "next" while more fields follow, "done" on the last. */
function labelEnterKeys(root: ParentNode) {
  for (const form of root.querySelectorAll('form')) {
    const fields = fieldsOf(form)
    fields.forEach((el, i) => {
      if (isTextField(el) && !el.hasAttribute('enterkeyhint')) el.setAttribute('enterkeyhint', fields.slice(i + 1).some(isTextField) ? 'next' : 'done')
    })
  }
}

export function installKeyboard() {
  const root = document.documentElement
  const vv = window.visualViewport

  // Only react to the keyboard opening or closing, not to every pixel of its animation or of page panning:
  // small changes are ignored, so the layout doesn't shake while typing.
  let last = { kb: -1, vvh: -1 }
  const update = () => {
    const vvh = Math.round(vv ? vv.height : window.innerHeight)
    let kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0
    if (kb < 120) kb = 0
    if (Math.abs(kb - last.kb) < 40 && Math.abs(vvh - last.vvh) < 40) return
    last = { kb, vvh }
    root.style.setProperty('--kb', `${kb}px`)
    root.style.setProperty('--vvh', `${vvh}px`)
    root.classList.toggle('kb-open', kb > 0)
  }
  update()
  vv?.addEventListener('resize', update)
  window.addEventListener('resize', update)

  // Once the keyboard has finished opening, scroll the field into view, only if it's actually hidden.
  document.addEventListener('focusin', (e) => {
    const el = e.target as Element
    if (!isTextField(el)) return
    setTimeout(() => {
      update()
      if (document.activeElement !== el) return
      const r = el.getBoundingClientRect()
      const top = vv ? vv.offsetTop : 0
      const bottom = top + (vv ? vv.height : window.innerHeight)
      // Leave room for a pinned save row under the field
      if (r.top < top + 8 || r.bottom > bottom - 80) el.scrollIntoView({ block: 'nearest' })
    }, 350)
  })
  document.addEventListener('focusout', () => setTimeout(update, 120))

  // Enter → next field; on the last field the form submits as usual.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
    const el = e.target as Element
    if (!(el instanceof HTMLInputElement) || !TYPING.test(el.type) || !el.form) return
    const fields = fieldsOf(el.form)
    const next = fields.slice(fields.indexOf(el) + 1).find((f) => isTextField(f) || f instanceof HTMLSelectElement)
    if (next && el.getAttribute('enterkeyhint') !== 'done') {
      e.preventDefault()
      next.focus()
    }
  })

  labelEnterKeys(document)
  new MutationObserver(() => labelEnterKeys(document)).observe(document.body, { childList: true, subtree: true })
}
