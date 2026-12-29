export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  SELF: Fetcher
  APP_URL: string
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  TOKEN_KEY: string
  INTERNAL_SECRET: string
  DEV_LOGIN?: string
  /** Optional Email Routing binding for feedback notifications. */
  FEEDBACK_EMAIL?: SendEmail
  FEEDBACK_TO?: string
}

export interface SessionUser {
  id: string
  name: string
  email: string
  picture: string | null
  householdId: string | null
  role: 'owner' | 'member' | null
}

export type AppEnv = { Bindings: Env; Variables: { user: SessionUser } }
