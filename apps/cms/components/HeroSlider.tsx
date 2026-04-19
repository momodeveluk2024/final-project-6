'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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

export default function HeroSlider({ 
  posts, 
  settings 
}: { 
  posts: any[], 
  settings: any[] 
}) {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Pick posts to display in the slider: designated hero posts first, then fallback to latest
  const heroPosts = posts.filter(p => p.isHero);
  const displayPosts = heroPosts.length > 0 ? heroPosts : posts.slice(0, 3);
  
  const getSetting = (key: string, fallback: string) => 
    settings.find((s: any) => s.key === key)?.value || fallback;

  if (displayPosts.length === 0) {
    return (
      <section className="home-hero">
        <div className="home-hero__glow" />
        <div className="home-hero__content">
          <span className="badge">{getSetting('heroBadge', 'Knowledge University')}</span>
          <h1 className="home-hero__title" dangerouslySetInnerHTML={{ __html: getSetting('heroTitle', 'Shaping the Future of Academic Research.') }}></h1>
          <p className="home-hero__subtitle">{getSetting('heroSubtitle', 'A digital curator of advanced scholarly insights. We bridge the gap between traditional academia and modern digital discourse.')}</p>
          <div className="home-hero__actions">
            <Link href="/blog" className="btn-primary">Explore Publications</Link>
          </div>
        </div>
      </section>
    );
  }

  const currentPost = displayPosts[currentIndex];
  const image = currentPost.imageUrl || extractFirstImage(currentPost.content);
  
  const next = () => setCurrentIndex((prev) => (prev + 1) % displayPosts.length);
  const prev = () => setCurrentIndex((prev) => (prev - 1 + displayPosts.length) % displayPosts.length);

  return (
    <section className="home-hero">
      <AnimatePresence mode="wait">
        <motion.div 
          key={currentIndex}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1 }}
          className="home-hero__bg-container"
        >
          {image ? (
            <div 
              className="home-hero__bg-image" 
              style={{ backgroundImage: `url(${image})` }} 
            />
          ) : (
            <div className="home-hero__glow" />
          )}
          <div className="home-hero__overlay" />
        </motion.div>
      </AnimatePresence>

      <div className="home-hero__content">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <span className="badge">{currentPost.author || 'Featured'}</span>
            <h1 className="home-hero__title">{currentPost.title}</h1>
            <p className="home-hero__subtitle">
              {currentPost.summary || cleanExcerpt(currentPost.content, 220) || "Explore this featured publication from our curated academic repository."}...
            </p>
            <div className="home-hero__actions">
              <Link href={`/blog/${currentPost.slug}`} className="btn-primary">Read Story</Link>
              
              {displayPosts.length > 1 && (
                <div className="hero-nav">
                  <button onClick={prev} className="hero-nav__btn" aria-label="Previous">
                    <ChevronLeft size={20} strokeWidth={2.5} />
                  </button>
                  <div className="hero-nav__divider" />
                  <span className="hero-nav__counter">{currentIndex + 1} / {displayPosts.length}</span>
                  <div className="hero-nav__divider" />
                  <button onClick={next} className="hero-nav__btn" aria-label="Next">
                    <ChevronRight size={20} strokeWidth={2.5} />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
