import { describe, expect, it } from 'vitest'
import { aisleFor, aisleOn, parseItem } from './shopping'

describe('parseItem', () => {
  it('reads a leading quantity, with or without a unit', () => {
    expect(parseItem('2 חלב 3%')).toEqual({ qty: '2', name: 'חלב 3%' })
    expect(parseItem('1.5 ק"ג עגבניות')).toEqual({ qty: '1.5 ק"ג', name: 'עגבניות' })
    expect(parseItem('במבה x3')).toEqual({ qty: '3', name: 'במבה' })
  })
  it('leaves names with numbers inside alone', () => {
    expect(parseItem('חלב 3%')).toEqual({ qty: null, name: 'חלב 3%' })
    expect(parseItem('  לחם  מלא ')).toEqual({ qty: null, name: 'לחם מלא' })
  })
})

describe('aisleFor', () => {
  it('places common items', () => {
    expect(aisleFor('חלב 3%')).toBe('dairy')
    expect(aisleFor('עגבניות שרי')).toBe('produce')
    expect(aisleFor('נוזל כלים')).toBe('cleaning')
    expect(aisleFor('חיתולים מידה 3')).toBe('baby')
    expect(aisleFor('אקמול')).toBe('pharmacy')
    expect(aisleFor('פיתות')).toBe('bakery')
    expect(aisleFor('משהו מוזר')).toBe('other')
    expect(aisleFor('דגני בוקר')).toBe('pantry')
    expect(aisleFor('מים')).toBe('drinks')
    expect(aisleFor('עוגיות מתוקות')).toBe('snacks')
    expect(aisleFor('דג סלמון')).toBe('meat')
  })
})

describe('aisles by kind of list', () => {
  it('uses pharmacy departments on a pharmacy list', () => {
    expect(aisleFor('ויטמין D', 'pharm')).toBe('vitamins')
    expect(aisleFor('פלסטרים', 'pharm')).toBe('firstaid')
    expect(aisleFor('משחת שיניים', 'pharm')).toBe('oral')
    expect(aisleFor('שמפו', 'pharm')).toBe('hygiene')
    expect(aisleFor('אקמול', 'pharm')).toBe('pharmacy')
  })
  it('uses home departments on a home list', () => {
    expect(aisleFor('אבקת כביסה', 'home')).toBe('laundry')
    expect(aisleFor('נוזל כלים', 'home')).toBe('cleaning')
    expect(aisleFor('מחבת', 'home')).toBe('kitchen')
    expect(aisleFor('נורות LED', 'home')).toBe('electric')
    expect(aisleFor('מגבות רחצה', 'home')).toBe('textile')
    expect(aisleFor('מגבות נייר', 'home')).toBe('cleaning')
    expect(aisleFor('ברגים', 'home')).toBe('tools')
    expect(aisleFor('עציץ', 'home')).toBe('garden')
    expect(aisleFor('חלב', 'home')).toBe('other')
  })
  it('keeps the supermarket departments on a grocery list', () => {
    expect(aisleFor('אבקת כביסה', 'grocery')).toBe('cleaning')
    expect(aisleFor('ויטמין C', 'grocery')).toBe('pharmacy')
  })
  it('re-sorts items saved under another kind of department', () => {
    expect(aisleOn({ name: 'אבקת כביסה', aisle: 'cleaning' }, 'home')).toBe('cleaning')
    expect(aisleOn({ name: 'נורה', aisle: 'home' }, 'home')).toBe('electric')
    expect(aisleOn({ name: 'ויטמין D', aisle: 'pharmacy' }, 'pharm')).toBe('pharmacy')
  })
})
