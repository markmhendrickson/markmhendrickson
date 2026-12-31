import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '@/i18n/LocaleContext'
import { localizePath } from '@/i18n/routing'
import { PostsFeedItems } from '@/components/PostsFeedItems'
import { usePostsFeedPage } from '@/lib/usePostsFeedPage'
import localizedHomeCopy from '@/i18n/homeCopy.localized.json'
import timelineData from '@cache/timeline.json'
import type { FeedItem } from '@/lib/postsFeed'

const LINK_CLASS = 'inline-flex items-center gap-2 border-b border-current pb-1 text-sm font-medium hover:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4'
const arcCompanies = ['TechCrunch', 'Plancast', 'KITE Solutions Inc.', 'Hiro Systems PBC (originally Blockstack)', 'Trust Machines (Leather)']
const arc = timelineData.filter((item) => arcCompanies.includes(item.company)).reverse()

type Principle = { title: string; body: string; image?: string; imageAlt?: string }
type HomeText = Record<string, unknown>
const str = (text: HomeText, key: string) => (typeof text[key] === 'string' ? (text[key] as string) : '')

function useHomeText() {
  const { locale } = useLocale()
  const en = localizedHomeCopy.en as HomeText
  const local = ((localizedHomeCopy as Record<string, HomeText>)[locale] ?? {}) as HomeText
  return { ...en, ...local } as HomeText
}

/**
 * Line art comes as a light and a dark file (`<base>-light.webp`, `<base>-dark.webp`).
 * The site's theme is a class on the root, so CSS shows one. The hidden one is out of the
 * accessibility tree (display: none) and, being lazy, is not fetched.
 * A base that already ends in an image extension is used as is.
 */
function ThemedImage({ base, alt, width, height, className }: { base: string; alt: string; width: number; height: number; className?: string }) {
  const common = { alt, width, height, loading: 'lazy' as const, decoding: 'async' as const }
  if (/\.(webp|png|jpe?g|avif|svg)$/i.test(base)) return <img src={base} className={className} {...common} />
  return (
    <>
      <img src={`${base}-light.webp`} className={`home-themed--light ${className ?? ''}`} {...common} />
      <img src={`${base}-dark.webp`} className={`home-themed--dark ${className ?? ''}`} {...common} />
    </>
  )
}

/** Section art from the copy file. Renders nothing when the image key is empty. */
function HomeImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  if (!src) return null
  return (
    <figure className={`home-art ${className ?? ''}`} data-reveal>
      <ThemedImage base={src} alt={alt} width={1600} height={1200} />
    </figure>
  )
}

function HomePrinciples({ items }: { items: Principle[] }) {
  if (!items.length) return null
  return (
    <ul className="home-principles" data-reveal>
      {items.map((item) => (
        <li key={item.title} className="home-principle">
          {item.image ? (
            <ThemedImage base={item.image} alt={item.imageAlt ?? ''} width={800} height={600} className="home-principle__image" />
          ) : null}
          <h3 className="home-principle__title">{item.title}</h3>
          <p className="home-principle__body">{item.body}</p>
        </li>
      ))}
    </ul>
  )
}

const RAIL = [
  ['home-who', 'introSectionName'],
  ['home-neotoma', 'neotomaSectionName'],
  ['home-ateles', 'atelesOwnSectionName'],
  ['home-constara', 'constaraSectionName'],
  ['home-principle', 'missionSectionName'],
  ['home-work', 'atelesSectionName'],
  ['home-arc', 'careerSectionName'],
  ['home-latest-posts', 'writingSectionName'],
] as const

/** One fixed position indicator: a dot rail on wide screens, a thin progress bar on narrow ones. */
function HomeRail({ text }: { text: HomeText }) {
  const [current, setCurrent] = useState<string>(RAIL[0][0])
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sections = RAIL.map(([id]) => document.querySelector<HTMLElement>(`section[aria-labelledby="${id}"]`)).filter(Boolean) as HTMLElement[]
    if (!sections.length || typeof IntersectionObserver === 'undefined') return
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) visible.set(entry.target.getAttribute('aria-labelledby') ?? '', entry.intersectionRatio)
      let best: string | null = null
      let bestRatio = 0
      for (const [id] of RAIL) {
        const ratio = visible.get(id) ?? 0
        if (ratio > bestRatio) { best = id; bestRatio = ratio }
      }
      if (best) setCurrent(best)
    }, { threshold: [0, 0.15, 0.3, 0.5, 0.7, 1], rootMargin: '-20% 0px -30% 0px' })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`
    }
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <>
      <div className="home-progress" aria-hidden="true"><div ref={bar} className="home-progress__bar" /></div>
      <nav aria-label="Page sections" className="home-rail">
        <ol>
          {RAIL.map(([id, key]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="home-rail__dot"
                aria-current={current === id ? 'true' : undefined}
              ><span className="home-rail__label">{str(text, key)}</span></a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  )
}

/** Fade-and-rise once per element. Content stays visible without JavaScript or with reduced motion. */
function useReveal(root: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const targets = [...el.querySelectorAll<HTMLElement>('[data-reveal]')]
    const viewport = window.innerHeight
    for (const target of targets) {
      if (target.getBoundingClientRect().top < viewport * 0.9) target.classList.add('is-visible')
    }
    el.classList.add('home-animate')
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 })
    targets.filter((target) => !target.classList.contains('is-visible')).forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [root])
}

export function HomeLatestPosts({ items, totalPages }: { items: FeedItem[]; totalPages: number }) {
  const { locale, t } = useLocale()
  const text = useHomeText()
  return (
    <section aria-labelledby="home-latest-posts" className="home-highlight home-highlight--posts">
      <div className="home-highlight__inner"><div className="home-highlight__content" data-reveal>
        <p className="home-highlight__eyebrow">{str(text, 'writingSectionName')}</p>
        <h2 id="home-latest-posts" className="home-highlight__heading">{str(text, 'writingHeading')}</h2>
        {items.length > 0 ? (<>
          <div className="home-posts-grid"><PostsFeedItems items={items} titleAs="h3" /></div>
          <p className="mt-10"><Link
            to={totalPages > 1 ? `${localizePath('/posts', locale)}?page=2` : localizePath('/posts', locale)}
            className={LINK_CLASS}
          >{totalPages > 1 ? t.homeMorePosts : t.homeViewAllPosts} →</Link></p>
        </>) : <p className="text-muted-foreground">{t.noPostsYet}</p>}
      </div></div>
    </section>
  )
}

/** A text column, with the section's art beside it only when the art exists. */
function Split({ image, alt, children }: { image: string; alt: string; children: React.ReactNode }) {
  return (
    <div className={`home-highlight__inner${image ? ' home-highlight__inner--split' : ''}`}>
      <div className="home-highlight__content" data-reveal>{children}</div>
      <HomeImage src={image} alt={alt} />
    </div>
  )
}

export default function Home() {
  const { locale } = useLocale()
  const { items: latestItems, totalPages } = usePostsFeedPage(1)
  const text = useHomeText()
  const root = useRef<HTMLDivElement>(null)
  useReveal(root)
  const principles = (key: string) => (Array.isArray(text[key]) ? (text[key] as Principle[]) : [])

  return (
    <div className="home-story" ref={root}>
      <HomeRail text={text} />

      <section aria-labelledby="home-who" className="home-highlight home-highlight--who">
        <div className="home-who">
          <div className="home-who__content" data-reveal>
            <p className="home-highlight__eyebrow">{str(text, 'introSectionName')}</p>
            <h1 id="home-who" className="home-highlight__title">{str(text, 'introHeading')}</h1>
            <p className="home-highlight__lead">{str(text, 'introBody')}</p>
          </div>
          <div className="home-who__portrait">
            <img src="/profile.jpg" alt={str(text, 'introHeading')} width={1448} height={2172} {...{ fetchpriority: "high" }} className="home-portrait" />
          </div>
        </div>
      </section>

      <section aria-labelledby="home-neotoma" className="home-highlight home-highlight--neotoma">
        <Split image={str(text, 'neotomaImage')} alt={str(text, 'neotomaImageAlt')}>
          <p className="home-highlight__eyebrow">{str(text, 'neotomaSectionName')}</p>
          <h2 id="home-neotoma" className="home-highlight__heading">{str(text, 'neotomaHeading')}</h2>
          <p className="home-highlight__lead">{str(text, 'neotomaBody')}</p>
          <a href="https://neotoma.io/" className={LINK_CLASS}>{str(text, 'neotomaLink')}</a>
        </Split>
        <div className="home-highlight__inner home-highlight__inner--follow">
          <HomePrinciples items={principles('neotomaPrinciples')} />
        </div>
      </section>

      <section aria-labelledby="home-ateles" className="home-highlight home-highlight--ateles">
        <Split image={str(text, 'atelesImage')} alt={str(text, 'atelesImageAlt')}>
          <p className="home-highlight__eyebrow">{str(text, 'atelesOwnSectionName')}</p>
          <h2 id="home-ateles" className="home-highlight__heading">{str(text, 'atelesOwnHeading')}</h2>
          <p className="home-highlight__lead">{str(text, 'atelesOwnBody')}</p>
          <a href="https://github.com/markmhendrickson/ateles" className={LINK_CLASS}>{str(text, 'atelesLink')}</a>
        </Split>
        <div className="home-highlight__inner home-highlight__inner--follow">
          <HomePrinciples items={principles('atelesPrinciples')} />
          <div className="home-caveat" data-reveal>
            <p className="home-highlight__eyebrow">{str(text, 'authoritySectionName')}</p>
            <h3 className="text-2xl font-medium tracking-tight">{str(text, 'authorityHeading')}</h3>
            <p className="home-highlight__lead">{str(text, 'authorityBody')}</p>
            <a href="https://markmhendrickson.com/posts/who-said-the-agent-could" className={LINK_CLASS}>{str(text, 'authorityLink')}</a>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-constara" className="home-highlight home-highlight--constara">
        <Split image={str(text, 'constaraImage')} alt={str(text, 'constaraImageAlt')}>
          <p className="home-highlight__eyebrow">{str(text, 'constaraSectionName')}</p>
          <h2 id="home-constara" className="home-highlight__heading">{str(text, 'constaraHeading')}</h2>
          <p className="home-highlight__lead">{str(text, 'constaraBody')}</p>
          <a href="https://constara.ai/en/" className={LINK_CLASS}>{str(text, 'constaraLink')}</a>
        </Split>
      </section>

      <section aria-labelledby="home-principle" className="home-highlight home-highlight--principle">
        <Split image={str(text, 'missionImage')} alt={str(text, 'missionImageAlt')}>
          <p className="home-highlight__eyebrow">{str(text, 'missionSectionName')}</p>
          <h2 id="home-principle" className="home-highlight__heading">{str(text, 'missionHeading')}</h2>
          <p className="home-highlight__lead">{str(text, 'missionBody')}</p>
          <p className="home-highlight__lead">{str(text, 'missionPrinciple')}</p>
        </Split>
      </section>

      <section aria-labelledby="home-work" className="home-highlight home-highlight--work">
        <Split image={str(text, 'workImage')} alt={str(text, 'workImageAlt')}>
          <p className="home-highlight__eyebrow">{str(text, 'atelesSectionName')}</p>
          <h2 id="home-work" className="home-highlight__heading">{str(text, 'atelesHeading')}</h2>
          <p className="home-highlight__lead">{str(text, 'workBody')}</p>
          <div className="mt-10">
            <p className="home-highlight__eyebrow">{str(text, 'bottegaSectionName')}</p>
            <h3 className="text-2xl font-medium tracking-tight">{str(text, 'bottegaHeading')}</h3>
            <p className="home-highlight__lead">{str(text, 'bottegaBody')}</p>
            <a href="https://bottega8.com/" className={LINK_CLASS}>{str(text, 'bottegaLink')}</a>
          </div>
        </Split>
      </section>

      <section aria-labelledby="home-arc" className="home-highlight home-highlight--arc">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content" data-reveal>
            <p className="home-highlight__eyebrow">{str(text, 'careerSectionName')}</p>
            <h2 id="home-arc" className="home-highlight__heading">{str(text, 'careerHeading')}</h2>
            <p className="home-highlight__lead">{str(text, 'careerBody')}</p>
            <Link to={localizePath('/timeline', locale)} className={LINK_CLASS}>{str(text, 'careerLink')}</Link>
          </div>
          <ol className="home-arc-list" data-reveal>{arc.map((item) => (
            <li key={item.company}><span>{item.date.split(' · ')[0]}</span><strong>{item.company}</strong></li>
          ))}</ol>
        </div>
      </section>

      <HomeLatestPosts items={latestItems} totalPages={totalPages} />
    </div>
  )
}
