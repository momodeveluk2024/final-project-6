import Link from 'next/link';
import { prisma } from '../lib/db';
import HeroSlider from '../components/HeroSlider';

function extractFirstImage(content: string): string | null {
  const match = content.match(/!\[.*?\]\((.*?)\)/);
  return match ? match[1] : null;
}

function cleanExcerpt(content: string, length: number): string {
  return content
    .replace(/!\[.*?\]\(.*?\)/g, '') // Remove images
    .replace(/[#*`]/g, '')           // Remove basic markdown
    .slice(0, length)
    .trim();
}

export default async function Home() {
  // Fetch everything in parallel via Prisma
  const [programs, seminars, posts, settings] = await Promise.all([
    prisma.program.findMany({ take: 3, orderBy: { order: 'asc' } }),
    prisma.seminar.findMany({ take: 3, orderBy: { createdAt: 'desc' } }),
    prisma.post.findMany({ 
      where: { status: 'published' }, 
      take: 6, // Fetch more for the slider + list
      orderBy: { updatedAt: 'desc' },
      include: { tags: true } 
    }),
    prisma.siteSettings.findMany(),
  ]);

  return (
    <div>
      {/* Hero Section - Using Slider */}
      <HeroSlider posts={posts} settings={settings} />

      {/* Latest Publications Section */}
      <section className="home-publications">
        <div className="home-publications__inner">
          <div className="section-header">
            <h2 className="home-programs__heading">Latest Publications</h2>
            <Link href="/blog" className="view-all">View all articles →</Link>
          </div>
          <div className="publication-grid">
            {posts.map((post) => {
              const image = post.imageUrl || extractFirstImage(post.content);
              return (
                <Link href={`/blog/${post.slug}`} key={post.id} className="pub-card-alt">
                  {image && (
                    <div className="pub-card-alt__image-wrapper">
                      <img src={image} alt={post.title} className="pub-card-alt__image" />
                    </div>
                  )}
                  <div className="pub-card-alt__content">
                    <span className="pub-card-alt__date">{new Date(post.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    <h3 className="pub-card-alt__title">{post.title}</h3>
                    <p className="pub-card-alt__excerpt">
                      {post.summary || cleanExcerpt(post.content, 100)}...
                    </p>
                    <span className="pub-card-alt__author">By {post.author}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Programs */}
      <section className="home-programs">
        <div className="home-programs__inner">
          <h2 className="home-programs__heading">Featured Academic Programs</h2>
          <div className="program-grid">
            {programs.map((prog: any) => (
              <div key={prog.id} className="program-card">
                <span className="program-card__category">{prog.category}</span>
                <h3 className="program-card__title">{prog.title}</h3>
                <p className="program-card__desc">{prog.description}</p>
                <span className="program-card__link">Learn more →</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Seminars & Newsletter */}
      <section className="home-bottom">
        <div className="home-bottom__inner">
          {/* Seminars */}
          <div className="seminars">
            <h2 className="seminars__heading">Upcoming Seminars</h2>
            <div className="seminars__list">
              {seminars.map((s: any) => (
                <div key={s.id} className="seminar-item">
                  <div className="seminar-item__date">
                    <span className="seminar-item__month">{s.date.split(' ')[0]}</span>
                    <span className="seminar-item__day">{s.date.split(' ')[1]}</span>
                  </div>
                  <div>
                    <h4 className="seminar-item__title">{s.title}</h4>
                    <p className="seminar-item__speaker">with {s.speaker}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Newsletter */}
          <div className="newsletter">
            <div className="newsletter__glow" />
            <div className="newsletter__card">
              <h3 className="newsletter__heading">The Scholar&apos;s Digest</h3>
              <p className="newsletter__desc">
                Subscribe to receive curated research highlights, upcoming events, and editorial insights directly to your inbox.
              </p>
              <form className="newsletter__form">
                <input
                  type="email"
                  placeholder="Your academic email address"
                  className="newsletter__input"
                  required
                />
                <button type="submit" className="btn-primary newsletter__btn">Subscribe</button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
