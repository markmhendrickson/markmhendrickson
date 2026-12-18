import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { StaticRouter } from 'react-router-dom/server'
import { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Layout } from './components/Layout'
import ErrorBoundary from '@shared/components/ErrorBoundary'
import Timeline from './pages/Timeline'
import Newsletter from './pages/Newsletter'
import NewsletterConfirm from './pages/NewsletterConfirm'
import Posts from './pages/Posts'
import Post from './pages/Post'
import Home from './pages/Home'
import SocialMedia from './pages/SocialMedia'
import Songs from './pages/Songs'
import Mcp from './pages/Mcp'
import Consulting from './pages/Consulting'
import Investing from './pages/Investing'
import Neotoma from './pages/Neotoma'
import Wisdom from './pages/Wisdom'
import HonorsThesis from './pages/HonorsThesis'
import Schedule from './pages/Schedule'
import NotFound from './pages/NotFound'
import SeriesIndex from './pages/SeriesIndex'
import TestError from './pages/TestError'
import {
  defaultLocale,
  localeToOgLocale,
  nonDefaultLocales,
  removedLocales,
  supportedLocales,
  type SupportedLocale,
} from './i18n/config'
import { LocaleProvider, useLocale } from './i18n/LocaleContext'
import { localizePath, resolvePreferredLocale, stripLocaleFromPath } from './i18n/routing'
import { redirectRemovedLocaleUrl } from './i18n/removed-locale-redirect.mjs'
import { UmamiRouteTracker } from './lib/analytics'

const isDev = import.meta.env.DEV || import.meta.env.VITE_SHOW_DRAFTS === 'true'

function RedirectToLocalizedHome() {
  const { locale } = useLocale()
  return <Navigate to={localizePath('/', locale)} replace />
}

function RedirectToLocalizedMeet() {
  const { locale } = useLocale()
  return <Navigate to={localizePath('/meet', locale)} replace />
}

function LegacyEnglishRedirect() {
  const location = useLocation()
  const target = stripLocaleFromPath(location.pathname || '/')
  return <Navigate replace to={`${target}${location.search}${location.hash}`} />
}

function RemovedLocaleRedirect() {
  const location = useLocation()
  const target = redirectRemovedLocaleUrl(`${location.pathname}${location.search}${location.hash}`, removedLocales)
  return <Navigate replace to={target || '/'} />
}

function PreferredLocaleAppRoutes() {
  const location = useLocation()
  const [preferredLocale, setPreferredLocale] = useState<SupportedLocale>(defaultLocale)
  const [hasResolvedLocale, setHasResolvedLocale] = useState(false)

  useEffect(() => {
    setPreferredLocale(resolvePreferredLocale())
    setHasResolvedLocale(true)
  }, [])

  // Keep first client render aligned with SSR to avoid hydration mismatch
  // when browser-preferred locale differs from default locale.
  if (!hasResolvedLocale || preferredLocale === defaultLocale) {
    return <LocalizedAppRoutes locale={defaultLocale} />
  }

  const target = localizePath(location.pathname || '/', preferredLocale)
  return <Navigate replace to={`${target}${location.search}${location.hash}`} />
}

function OpenGraphLocale({ locale }: { locale: SupportedLocale }) {
  return (
    <Helmet>
      <meta property="og:locale" content={localeToOgLocale[locale]} />
      {supportedLocales
        .filter((altLocale) => altLocale !== locale)
        .map((altLocale) => (
          <meta key={altLocale} property="og:locale:alternate" content={localeToOgLocale[altLocale]} />
        ))}
    </Helmet>
  )
}

function LocalizedAppRoutes({ locale }: { locale: SupportedLocale }) {
  return (
    <LocaleProvider locale={locale}>
      <OpenGraphLocale locale={locale} />
      <Routes>
        <Route index element={<Layout><Home /></Layout>} />
        <Route path="about" element={<Navigate to={localizePath('/', locale)} replace />} />
        <Route path="timeline" element={<Layout><Timeline /></Layout>} />
        <Route path="newsletter" element={<Layout><Newsletter /></Layout>} />
        <Route path="newsletter/confirm" element={<Layout><NewsletterConfirm /></Layout>} />
        <Route path="posts" element={<Layout><Posts /></Layout>} />
        <Route path="posts/draft" element={isDev ? <Layout><Posts draft /></Layout> : <Layout><NotFound /></Layout>} />
        <Route
          path="posts/customer-development-with-agents"
          element={
            <Navigate
              to={localizePath('/posts/customer-research-through-agents', locale)}
              replace
            />
          }
        />
        <Route
          path="posts/personalized-customer-research-with-agents"
          element={
            <Navigate
              to={localizePath('/posts/customer-research-through-agents', locale)}
              replace
            />
          }
        />
        <Route path="posts/series" element={<Layout><SeriesIndex /></Layout>} />
        <Route path="posts/series/:seriesSlug" element={<Layout><SeriesIndex /></Layout>} />
        <Route path="posts/:slug" element={<Layout><Post /></Layout>} />
        <Route path="links" element={<Layout><SocialMedia /></Layout>} />
        <Route path="meet" element={<Layout><Schedule /></Layout>} />
        <Route path="schedule" element={<Navigate to={localizePath('/meet', locale)} replace />} />
        <Route path="songs" element={<Layout><Songs /></Layout>} />
        <Route path="agent" element={<Layout><Mcp /></Layout>} />
        <Route path="consulting" element={<Layout><Consulting /></Layout>} />
        <Route path="investing" element={<Layout><Investing /></Layout>} />
        <Route path="neotoma" element={<Layout><Neotoma /></Layout>} />
        <Route path="wisdom" element={<Layout><Wisdom /></Layout>} />
        <Route path="honors-thesis" element={<Layout><HonorsThesis /></Layout>} />
        <Route path="honors-thesis/chapter/:chapterSlug" element={<Layout><HonorsThesis /></Layout>} />
        <Route path="honors-thesis/chapter/:chapterSlug/section/:sectionSlug" element={<Layout><HonorsThesis /></Layout>} />
        <Route path="test-error" element={<Layout><TestError /></Layout>} />
        <Route path="*" element={<Layout><NotFound /></Layout>} />
      </Routes>
    </LocaleProvider>
  )
}

const routes = (
  <Routes>
    {defaultLocale === 'en' && <Route path="/en/*" element={<LegacyEnglishRedirect />} />}
    {nonDefaultLocales.map((locale) => (
      <Route key={locale} path={`/${locale}/*`} element={<LocalizedAppRoutes locale={locale} />} />
    ))}
    {removedLocales.map((locale) => (
      <Route key={locale} path={`/${locale}/*`} element={<RemovedLocaleRedirect />} />
    ))}
    <Route path="/*" element={<PreferredLocaleAppRoutes />} />
  </Routes>
)

interface AppProps {
  /** When set, use StaticRouter for server-side rendering */
  url?: string
}

const routerFuture = {
  v7_startTransition: true,
  v7_relativeSplatPath: true,
}

function App({ url }: AppProps) {
  const router = url != null ? (
    <StaticRouter location={url}>{routes}</StaticRouter>
  ) : (
    <BrowserRouter future={routerFuture}>
      <UmamiRouteTracker />
      {routes}
    </BrowserRouter>
  )
  return <ErrorBoundary>{router}</ErrorBoundary>
}

export default App
