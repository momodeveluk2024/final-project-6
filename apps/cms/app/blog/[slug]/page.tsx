import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Minimal Markdown renderer — handles images, bold, italic, links,
 * headings, and paragraphs without pulling in a heavy library.
 */
function renderMarkdown(text: string) {
  // Split into paragraphs
  const blocks = text.split(/\n{2,}/);

  return blocks.map((block, i) => {
    const trimmed = block.trim();
    if (!trimmed) return null;

    // Heading detection
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2];
      const Tag = `h${level}` as keyof JSX.IntrinsicElements;
      return <Tag key={i}>{content}</Tag>;
    }

    // Process inline elements
    const parts = processInline(trimmed);
    return <p key={i}>{parts}</p>;
  });
}

/** Process inline markdown: images, links, bold, italic */
function processInline(text: string): (string | JSX.Element)[] {
  const result: (string | JSX.Element)[] = [];
  // Pattern matches: images, links, bold, italic
  const regex = /!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*(.+?)\*\*|\*(.+?)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    // Push text before the match
    if (match.index > lastIndex) {
      result.push(text.slice(lastIndex, match.index));
    }

    if (match[1] !== undefined || match[2] !== undefined) {
      // Image: ![alt](url)
      const alt = match[1] || '';
      const src = match[2];
      result.push(
        <img
          key={`img-${key++}`}
          src={src}
          alt={alt}
          style={{
            width: '100%',
            maxWidth: '100%',
            borderRadius: '1rem',
            margin: '1.5rem 0',
            boxShadow: '0 20px 40px rgba(48, 51, 47, 0.08)',
          }}
        />,
      );
    } else if (match[3] !== undefined) {
      // Link: [text](url)
      result.push(
        <a key={`a-${key++}`} href={match[4]} target="_blank" rel="noopener noreferrer">
          {match[3]}
        </a>,
      );
    } else if (match[5] !== undefined) {
      // Bold: **text**
      result.push(<strong key={`b-${key++}`}>{match[5]}</strong>);
    } else if (match[6] !== undefined) {
      // Italic: *text*
      result.push(<em key={`i-${key++}`}>{match[6]}</em>);
    }

    lastIndex = match.index + match[0].length;
  }

  // Push remaining text
  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex));
  }

  return result;
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await prisma.post.findUnique({ where: { slug } });
  if (!post) notFound();

  return (
    <main className="article-container">
      {/* ── Back Link ── */}
      <Link href="/blog" className="back-link">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
          />
        </svg>
        Back to articles
      </Link>

      {/* ── Article Header ── */}
      <header className="article-header">
        <div className="post-meta">
          <span>{post.author}</span>
          <span className="dot" />
          <time>
            {new Date(post.updatedAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </time>
          {post.createdBy === 'ai-agent' && (
            <span className="badge agent">AI Agent</span>
          )}
        </div>
        <h1>{post.title}</h1>
      </header>

      <hr className="article-divider" />

      {/* ── Article Body (with Markdown rendering) ── */}
      <div className="article-body">{renderMarkdown(post.content)}</div>
    </main>
  );
}
