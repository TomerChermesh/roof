import { CATEGORIES } from '../../shared/categories'
import { isIsoDate, isMonth } from '../../shared/dates'

export type FieldType =
  | { kind: 'str'; max: number }
  | { kind: 'int'; min: number; max: number }
  | { kind: 'amount' }
  | { kind: 'date' }
  | { kind: 'datetime' }
  | { kind: 'month' }
  | { kind: 'category' }
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'bool' }

export interface FieldSpec {
  col: string
  type: FieldType
  required?: boolean
  nullable?: boolean
}

export class ValidationError extends Error {
  constructor(public field: string) {
    super(`invalid ${field}`)
  }
}

function check(name: string, spec: FieldSpec, v: unknown): unknown {
  if (v === null || v === '' || v === undefined) {
    if (spec.required) throw new ValidationError(name)
    return null
  }
  const t = spec.type
  switch (t.kind) {
    case 'str':
      if (typeof v !== 'string') throw new ValidationError(name)
      return v.trim().slice(0, t.max)
    case 'int':
      if (typeof v !== 'number' || !Number.isInteger(v) || v < t.min || v > t.max) throw new ValidationError(name)
      return v
    case 'amount':
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 100_000_000_00) throw new ValidationError(name)
      return v
    case 'date':
      if (!isIsoDate(v)) throw new ValidationError(name)
      return v
    case 'datetime':
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?([.]\d+)?(Z|[+-]\d{2}:\d{2})?)?$/.test(v)) throw new ValidationError(name)
      return v
    case 'month':
      if (!isMonth(v)) throw new ValidationError(name)
      return v
    case 'category':
      if (!(CATEGORIES as readonly string[]).includes(v as string)) throw new ValidationError(name)
      return v
    case 'enum':
      if (!t.values.includes(v as string)) throw new ValidationError(name)
      return v
    case 'bool':
      if (typeof v !== 'boolean') throw new ValidationError(name)
      return v ? 1 : 0
  }
}

/** Validates a request body against field specs; returns column → value for present fields. */
export function readBody(body: unknown, fields: Record<string, FieldSpec>, partial: boolean): Record<string, unknown> {
  if (!body || typeof body !== 'object') throw new ValidationError('body')
  const b = body as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [name, spec] of Object.entries(fields)) {
    if (partial && !(name in b)) continue
    out[spec.col] = check(name, partial ? { ...spec, required: spec.required && name in b } : spec, b[name])
  }
  return out
}

export const str = (max: number): FieldType => ({ kind: 'str', max })
export const int = (min: number, max: number): FieldType => ({ kind: 'int', min, max })
export const oneOf = (values: readonly string[]): FieldType => ({ kind: 'enum', values })
