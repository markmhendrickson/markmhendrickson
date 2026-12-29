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
  const text = { ...localizedHomeCopy.en, ...localizedHomeCopy[locale] }
  return (
    <section aria-labelledby="home-latest-posts" className="home-highlight home-highlight--posts">
      <div className="home-highlight__inner"><div className="home-highlight__content">
        <span className="home-highlight__index" aria-hidden="true">08 / 08</span>
        <p className="home-highlight__eyebrow">{text.writingSectionName}</p>
        <h2 id="home-latest-posts" className="home-highlight__heading">{text.writingHeading}</h2>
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
            <span className="home-highlight__index" aria-hidden="true">01 / 08</span>
            <p className="home-highlight__eyebrow">{text.introSectionName}</p>
            <h1 id="home-who" className="home-highlight__title">{text.introHeading}</h1>
            <p className="home-highlight__lead">{text.introBody}</p>
          </div>
          <div className="home-portrait-frame"><img src="/profile.jpg" alt={text.introHeading} className="home-portrait" /></div>
        </div>
      </section>

      <section aria-labelledby="home-neotoma" className="home-highlight home-highlight--neotoma">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">02 / 08</span>
            <p className="home-highlight__eyebrow">{text.neotomaSectionName}</p>
            <h2 id="home-neotoma" className="home-highlight__heading">{text.neotomaHeading}</h2>
            <p className="home-highlight__lead">{text.neotomaBody}</p>
            <a href="https://neotoma.io/" className={LINK_CLASS}>{text.neotomaLink}</a>
          </div>
          <div className="home-record" aria-hidden="true">
            <div className="home-record__source">MCP <span>REST API</span> CLI</div>
            <div className="home-record__line" />
            <div className="home-record__core">Neotoma</div>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-ateles" className="home-highlight home-highlight--ateles">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">03 / 08</span>
            <p className="home-highlight__eyebrow">{text.atelesOwnSectionName}</p>
            <h2 id="home-ateles" className="home-highlight__heading">{text.atelesOwnHeading}</h2>
            <p className="home-highlight__lead">{text.atelesOwnBody}</p>
            <a href="https://github.com/markmhendrickson/ateles" className={LINK_CLASS}>{text.atelesLink}</a>


            <div className="mt-10">
              <p className="home-highlight__eyebrow">{text.authoritySectionName}</p>
              <h3 className="text-2xl font-medium tracking-tight">{text.authorityHeading}</h3>
              <p className="home-highlight__lead">{text.authorityBody}</p>
              <a href="https://markmhendrickson.com/posts/who-said-the-agent-could" className={LINK_CLASS}>{text.authorityLink}</a>
            </div>
          </div>
          <div className="home-work-diagram" aria-hidden="true"><span>Mark</span><span>Neotoma</span><span>Ateles</span></div>
        </div>
      </section>

      <section aria-labelledby="home-constara" className="home-highlight home-highlight--constara">
        <div className="home-highlight__inner">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">04 / 08</span>
            <p className="home-highlight__eyebrow">{text.constaraSectionName}</p>
              <h2 id="home-constara" className="home-highlight__heading">{text.constaraHeading}</h2>
              <p className="home-highlight__lead">{text.constaraBody}</p>
              <a href="https://constara.ai/en/" className={LINK_CLASS}>{text.constaraLink}</a>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-principle" className="home-highlight home-highlight--principle">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">05 / 08</span>
            <p className="home-highlight__eyebrow">{text.missionSectionName}</p>
            <h2 id="home-principle" className="home-highlight__heading">{text.missionHeading}</h2>
            <p className="home-highlight__lead">{text.missionBody}</p>
            <p className="home-highlight__lead">{text.missionPrinciple}</p>
          </div>
          <div className="home-orbit" aria-hidden="true"><span /><span /><span /><span /></div>
        </div>
      </section>

      <section aria-labelledby="home-work" className="home-highlight home-highlight--work">
        <div className="home-highlight__inner">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">06 / 08</span>
            <p className="home-highlight__eyebrow">{text.atelesSectionName}</p>
            <h2 id="home-work" className="home-highlight__heading">{text.atelesHeading}</h2>
            <p className="home-highlight__lead">{text.workBody}</p>


            <div className="mt-10">
              <p className="home-highlight__eyebrow">{text.bottegaSectionName}</p>
              <h3 className="text-2xl font-medium tracking-tight">{text.bottegaHeading}</h3>
              <p className="home-highlight__lead">{text.bottegaBody}</p>
              <a href="https://bottega8.com/" className={LINK_CLASS}>{text.bottegaLink}</a>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-arc" className="home-highlight home-highlight--arc">
        <div className="home-highlight__inner home-highlight__inner--split">
          <div className="home-highlight__content">
            <span className="home-highlight__index" aria-hidden="true">07 / 08</span>
            <p className="home-highlight__eyebrow">{text.careerSectionName}</p>
            <h2 id="home-arc" className="home-highlight__heading">{text.careerHeading}</h2>
            <p className="home-highlight__lead">{text.careerBody}</p>
            <Link to={localizePath('/timeline', locale)} className={LINK_CLASS}>{text.careerLink}</Link>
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
