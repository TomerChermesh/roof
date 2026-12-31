import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { ConfirmHost } from './components/ConfirmHost'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import { ApiError } from './lib/api'
import { I18nProvider, useI18n } from './lib/i18n'
import { useMe } from './lib/me'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { Welcome } from './pages/Welcome'

const Money = lazy(() => import('./pages/Money').then((m) => ({ default: m.Money })))
const Tasks = lazy(() => import('./pages/Tasks').then((m) => ({ default: m.Tasks })))
const HouseCard = lazy(() => import('./pages/HouseCard').then((m) => ({ default: m.HouseCard })))
const Shopping = lazy(() => import('./pages/Shopping').then((m) => ({ default: m.Shopping })))
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })))
const More = lazy(() => import('./pages/More').then((m) => ({ default: m.More })))
const Reminders = lazy(() => import('./pages/Reminders').then((m) => ({ default: m.Reminders })))
const Household = lazy(() => import('./pages/Household').then((m) => ({ default: m.Household })))
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })))
const Feedback = lazy(() => import('./pages/Feedback').then((m) => ({ default: m.Feedback })))
const Privacy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })))
const Terms = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Terms })))

function RequireHousehold() {
  const { data, error, loading } = useMe()
  const { pathname } = useLocation()
  if (loading) return <Spinner />
  // Signed out, the home page is the public page that explains Roof (Google's reviewers look here)
  if (error instanceof ApiError && error.status === 401) return pathname === '/' ? <Login /> : <Navigate to="/login" replace />
  if (error || !data) return <Spinner />
  if (!data.household) return <Navigate to="/welcome" replace />
  return <Outlet />
}

function RequireNoHousehold() {
  const { data, error, loading } = useMe()
  if (loading) return <Spinner />
  if (error instanceof ApiError && error.status === 401) return <Navigate to="/login" replace />
  if (data?.household) return <Navigate to="/" replace />
  return <Outlet />
}

function RedirectIfSignedIn() {
  const { data, loading } = useMe()
  if (loading) return <Spinner />
  if (data) return <Navigate to={data.household ? '/' : '/welcome'} replace />
  return <Outlet />
}

function NotFound() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-[17px]">{t('notFound')}</p>
      <a href="/" className="font-medium text-pine underline">
        {t('nav.home')}
      </a>
    </div>
  )
}

export default function App() {
  return (
    <I18nProvider>
      <ConfirmHost />
      <BrowserRouter>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route element={<RedirectIfSignedIn />}>
              <Route path="/login" element={<Login />} />
            </Route>
            <Route path="/join/:token" element={<Login invite />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route element={<RequireNoHousehold />}>
              <Route path="/welcome" element={<Welcome />} />
            </Route>
            <Route element={<RequireHousehold />}>
              <Route element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="/money/*" element={<Money />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/tasks/shopping" element={<Shopping />} />
                <Route path="/more/house" element={<HouseCard />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/more" element={<More />} />
                <Route path="/more/reminders" element={<Reminders />} />
                <Route path="/more/household" element={<Household />} />
                <Route path="/more/settings" element={<Settings />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </I18nProvider>
  )
}
