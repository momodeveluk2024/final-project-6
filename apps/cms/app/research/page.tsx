import React from 'react';
import Link from 'next/link';
import * as motion from 'framer-motion/client';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fetchTopics() {
  const res = await fetch('http://localhost:3001/api/v1/research-topics', { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return data.topics || [];
}

async function fetchPublications() {
  const res = await fetch('http://localhost:3001/api/v1/publications', { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return data.publications || [];
}

export default async function ResearchPage() {
  const topics = await fetchTopics();
  const publications = await fetchPublications();

  const settings = await prisma.siteSettings.findMany();
  const getSetting = (key: string, fallback: string) => 
    settings.find(s => s.key === key)?.value || fallback;

  const researchTitle = getSetting('researchTitle', 'Pioneering the <br/><span className="research-hero__accent">Future of Thought.</span>');
  const researchSubtitle = getSetting('researchSubtitle', 'A curated collection of recent faculty investigations and peer-reviewed studies.');
  const callForPapersTitle = getSetting('callForPapersTitle', 'Call for Papers');
  const callForPapersDesc = getSetting('callForPapersDesc', 'We are currently accepting submissions for our upcoming symposium on Digital Humanities.');

  return (
    <div className="page-container page-container--wide">
      {/* Hero */}
      <section className="research-hero">
        <motion.h1 
          className="research-hero__title"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          dangerouslySetInnerHTML={{ __html: researchTitle }}
        >
        </motion.h1>
        <motion.p 
          className="research-hero__subtitle"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          {researchSubtitle}
        </motion.p>
      </section>

      <div className="research-layout">
        {/* Sidebar */}
        <aside className="research-sidebar">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            <h3 className="section-label">Research Topics</h3>
            <div className="topic-chips">
              {topics.map((topic: any) => (
                <button key={topic.id} className="topic-chip">{topic.name}</button>
              ))}
            </div>
          </motion.div>
          <motion.div 
            className="cta-card"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.6 }}
          >
            <h4 className="cta-card__title">{callForPapersTitle}</h4>
            <p className="cta-card__desc">{callForPapersDesc}</p>
            <button className="btn-outline" style={{width:'100%',textAlign:'center'}}>Learn More</button>
          </motion.div>
        </aside>

        {/* Publications */}
        <div className="publications-grid">
          {publications.map((pub: any, index: number) => (
            <motion.div
              key={pub.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
            >
              <Link href="#" className="pub-card" style={{ display: 'block', height: '100%' }}>
                <div className="pub-card__image" style={{ backgroundImage: `url(${pub.imageUrl})` }} />
                <div className="pub-card__overlay" />
                <div className="pub-card__content">
                  <span className="pub-card__date">{pub.date}</span>
                  <h2 className="pub-card__title">{pub.title}</h2>
                  <div className="pub-card__author">
                    <div className="pub-card__avatar">{pub.author.charAt(0)}</div>
                    <span>{pub.author}</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
