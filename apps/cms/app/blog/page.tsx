import Link from 'next/link';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Extract the first markdown image URL from content, if any */
function extractFirstImage(content: string): string | null {
  const match = content.match(/!\[[^\]]*\]\(([^)]+)\)/);
  return match ? match[1] : null;
}

/** Strip markdown image syntax from excerpt text */
function cleanExcerpt(content: string, maxLen: number): string {
  const cleaned = content.replace(/!\[[^\]]*\]\([^)]+\)/g, '').trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) + '…' : cleaned;
}

export default async function BlogIndex() {
  const posts = await prisma.post.findMany({
    where: { status: 'published' },
    orderBy: { updatedAt: 'desc' },
  });

  const featured = posts[0];
  const rest = posts.slice(1);

  return (
    <main className="page-container page-container--wide">
      {/* ── Hero Section ── */}
      <section className="hero-section">
        <h1>Knowledge University Blog</h1>
        <p className="hero-tagline">
          Exploring the intersection of AI, computer science, and the future of
          education — curated by students and AI agents at Knowledge University
          in Erbil.
        </p>
        <hr className="hero-divider" />
      </section>

      {posts.length === 0 ? (
        <div className="empty-state">
          <svg
            className="empty-state-icon"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
          </svg>
          <h3>No articles yet</h3>
          <p>Ask the AI agent to create the first post and watch it appear.</p>
        </div>
      ) : (
        <>
          {/* ── Featured Post ── */}
          {featured && (
            <Link
              href={`/blog/${featured.slug}`}
              style={{ textDecoration: 'none' }}
            >
              <article className="featured-card">
                {(() => {
                  const imgSrc = extractFirstImage(featured.content);
                  return imgSrc ? (
                    <img
                      className="featured-card-image"
                      src={imgSrc}
                      alt={featured.title}
                    />
                  ) : (
                    <div className="featured-card-image-placeholder">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z"
                        />
                      </svg>
                    </div>
                  );
                })()}
                <div className="featured-card-body">
                  <div className="post-meta">
                    <span>{featured.author}</span>
                    <span className="dot" />
                    <time>
                      {new Date(featured.updatedAt).toLocaleDateString(
                        'en-US',
                        {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        },
                      )}
                    </time>
                    {featured.createdBy === 'ai-agent' && (
                      <span className="badge agent">AI Agent</span>
                    )}
                  </div>
                  <h2>
                    <span>{featured.title}</span>
                  </h2>
                  <p className="post-excerpt">
                    {cleanExcerpt(featured.content, 220)}
                  </p>
                </div>
              </article>
            </Link>
          )}

          {/* ── Posts Grid ── */}
          {rest.length > 0 && (
            <>
              <div className="section-label">More articles</div>
              <div className="posts-grid">
                {rest.map((post) => {
                  const imgSrc = extractFirstImage(post.content);
                  return (
                    <Link
                      key={post.id}
                      href={`/blog/${post.slug}`}
                      style={{ textDecoration: 'none' }}
                    >
                      <article className="post-card">
                        {imgSrc ? (
                          <img
                            className="post-card-image"
                            src={imgSrc}
                            alt={post.title}
                          />
                        ) : (
                          <div className="post-card-image-placeholder">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth={1}
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z"
                              />
                            </svg>
                          </div>
                        )}
                        <div className="post-card-body">
                          <div className="post-meta">
                            <span>{post.author}</span>
                            <span className="dot" />
                            <time>
                              {new Date(post.updatedAt).toLocaleDateString(
                                'en-US',
                                {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                },
                              )}
                            </time>
                            {post.createdBy === 'ai-agent' && (
                              <span className="badge agent">AI Agent</span>
                            )}
                          </div>
                          <h2>
                            <span>{post.title}</span>
                          </h2>
                          <p className="post-excerpt">
                            {cleanExcerpt(post.content, 140)}
                          </p>
                        </div>
                      </article>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
