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

export function HomeLatestPosts({ items, totalPages }: { items: FeedItem[]; totalPages: number }) {
  const { locale, t } = useLocale()
  return (
    <section aria-labelledby="home-latest-posts" className="home-highlight home-highlight--posts">
      <div className="home-highlight__inner"><div className="home-highlight__content">
        <span className="home-highlight__index" aria-hidden="true">06 / 06</span>
        <h2 id="home-latest-posts" className="home-highlight__heading">{t.homeLatestPosts}</h2>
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

export default function Home() {
  const { locale } = useLocale()
  const { items: latestItems, totalPages } = usePostsFeedPage(1)
  const text = { ...localizedHomeCopy.en, ...localizedHomeCopy[locale] }

  return (
    <div className="home-story">
      <section aria-labelledby="home-who" className="home-highlight home-highlight--who">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">01 / 06</span>
            <h1 id="home-who" className="home-highlight__title">{text.name}</h1>
            <p className="home-highlight__lead">{text.whoRole}</p>
          </div>
          <div className="home-portrait-frame"><img src="/profile.jpg" alt={text.name} className="home-portrait" /></div>
        </div>
      </section>

      <section aria-labelledby="home-neotoma" className="home-highlight home-highlight--neotoma">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">02 / 06</span>
            <p className="home-highlight__eyebrow">{text.p1Link}</p>
            <h2 id="home-neotoma" className="home-highlight__heading">{text.neotomaHeading}</h2>
            <p className="home-highlight__lead">{text.neotomaDescription}</p>
            <Link to={localizePath('/posts/neotoma-developer-release', locale)} className={LINK_CLASS}>{text.p1Link} ↗</Link>
          </div>
          <div className="home-record" aria-hidden="true">
            <div className="home-record__source">MCP <span>REST API</span> CLI</div>
            <div className="home-record__line" />
            <div className="home-record__core">{text.p1Link}</div>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-principle" className="home-highlight home-highlight--principle">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">03 / 06</span>
            <h2 id="home-principle" className="home-highlight__heading">{text.principleHeading}</h2>
            <p className="home-highlight__lead">{text.principleDescription}</p>
          </div>
          <div className="home-orbit" aria-hidden="true"><span /><span /><span /><span /></div>
        </div>
      </section>

      <section aria-labelledby="home-work" className="home-highlight home-highlight--work">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">04 / 06</span>
            <h2 id="home-work" className="home-highlight__heading">{text.workHeading}</h2>
            <p className="home-highlight__lead">{text.workDescription} {text.p3Link}{text.p3After}</p>
            <Link to={localizePath('/posts/the-swarm-that-runs-my-work', locale)} className={LINK_CLASS}>{text.p3Link} ↗</Link>
          </div>
          <div className="home-work-diagram" aria-hidden="true"><span>{text.diagramMark}</span><span>{text.p1Link}</span><span>{text.p3Link}</span></div>
        </div>
      </section>

      <section aria-labelledby="home-arc" className="home-highlight home-highlight--arc">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">05 / 06</span>
            <h2 id="home-arc" className="home-highlight__heading">{text.arcHeading}</h2>
            <p className="home-highlight__lead">{text.arcDescription}</p>
            <Link to={localizePath('/timeline', locale)} className={LINK_CLASS}>{text.p4Link} ↗</Link>
          </div>
          <ol className="home-arc-list">{arc.map((item) => (
            <li key={item.company}><span>{item.date.split(' · ')[0]}</span><strong>{item.company}</strong></li>
          ))}</ol>
        </div>
      </section>

      <HomeLatestPosts items={latestItems} totalPages={totalPages} />
    </div>
  )
}
