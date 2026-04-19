import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Knowledge University Blog',
  description:
    'A premium editorial blog powered by AI agents over MCP — Knowledge University.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* ── Glassmorphism Top Navigation ── */}
        <nav className="topnav">
          <a href="/" className="topnav-brand" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="topnav-logo">KU</div>
            <div>
              <div className="topnav-title">Knowledge University</div>
              <div className="topnav-subtitle">Editorial & Research</div>
            </div>
          </a>
          <div className="topnav-links">
            <a href="/programs">Programs</a>
            <a href="/blog">Articles</a>
            <a href="/research">Research</a>
            <a href="/about">About</a>
          </div>
        </nav>

        {children}

        {/* ── Footer ── */}
        <footer className="site-footer">
          <p>
            © {new Date().getFullYear()} Knowledge University — Erbil, Iraq •
            Powered by AI Agents & MCP
          </p>
        </footer>
      </body>
    </html>
  );
}
