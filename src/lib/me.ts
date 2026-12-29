import type { Me, Member } from '../../shared/types'
import { useQuery } from './api'

export function useMe() {
  return useQuery<Me>('/me', 60_000)
}

export function useMembers(): Member[] {
  return useMe().data?.members ?? []
}

export function memberById(members: Member[], id: string | null | undefined): Member | undefined {
  return id ? members.find((m) => m.id === id) : undefined
}
