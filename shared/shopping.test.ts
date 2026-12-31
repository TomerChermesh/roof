import { describe, expect, it } from 'vitest'
import { aisleFor, parseItem } from './shopping'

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
