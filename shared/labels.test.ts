import { describe, expect, it } from 'vitest'
import { labelCategory, labelQuery } from './labels'

describe('labelCategory', () => {
  it('reads the leaf of nested labels', () => {
    expect(labelCategory('Home/Arnona')).toBe('arnona')
    expect(labelCategory('Home/Electricity')).toBe('electricity')
    expect(labelCategory('Home/Water')).toBe('water')
    expect(labelCategory('Home/Building Committee')).toBe('committee')
    expect(labelCategory('דירה/ועד בית')).toBe('committee')
    expect(labelCategory('חשבונות/חשמל')).toBe('electricity')
  })
  it('ignores labels that are not bill categories', () => {
    expect(labelCategory('Home')).toBeNull()
    expect(labelCategory('Home/Furniture')).toBeNull()
    expect(labelCategory('Home/Maintenance')).toBeNull()
    expect(labelCategory('University/Psychometric')).toBeNull()
    expect(labelCategory('Home/Contracts & Documents')).toBeNull()
  })
  it('spells labels the way Gmail search does', () => {
    expect(labelQuery('Home/Building Committee')).toBe('label:home-building-committee')
  })
})
