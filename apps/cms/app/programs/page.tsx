import React from 'react';
import * as motion from 'framer-motion/client';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fetchPrograms() {
  const res = await fetch('http://localhost:3001/api/v1/programs', { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return data.programs || [];
}

export default async function AcademicProgramsPage() {
  const allPrograms = await fetchPrograms();
  const degreePrograms = allPrograms.filter((p: any) => p.type === 'degree');
  const microCredentials = allPrograms.filter((p: any) => p.type === 'micro-credential');

  const settings = await prisma.siteSettings.findMany();
  const getSetting = (key: string, fallback: string) => 
    settings.find(s => s.key === key)?.value || fallback;

  const programsTitle = getSetting('programsTitle', 'Disciplines of <br/><span className="programs-hero__accent">Tomorrow.</span>');
  const facultyTitle = getSetting('facultyTitle', 'School of Artificial Intelligence');
  const facultyDesc = getSetting('facultyDesc', 'Bridging the gap between computational models and human cognition.');

  return (
    <div className="page-container page-container--wide">
      {/* Hero */}
      <section className="programs-hero">
        <div className="programs-hero__text">
          <motion.h1 
            className="programs-hero__title"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            dangerouslySetInnerHTML={{ __html: programsTitle }}
          >
          </motion.h1>
        </div>
        <motion.div 
          className="programs-hero__search"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          <div className="search-bar">
            <input type="text" placeholder="Search courses..." className="search-bar__input" />
            <button className="search-bar__btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </button>
          </div>
        </motion.div>
      </section>

      {/* Degree Programs */}
      <section style={{marginBottom: '4rem'}}>
        <h2 className="section-label">Degree Programs</h2>
        <div className="degree-scroll">
          {degreePrograms.map((prog: any, idx: number) => (
            <motion.div 
              key={prog.id} 
              className="degree-card"
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
            >
              <div className="degree-card__number">0{idx + 1}</div>
              <h3 className="degree-card__title">{prog.title}</h3>
              <p className="degree-card__desc">{prog.description}</p>
              <button className="degree-card__link">
                Explore Curriculum <span className="degree-card__line" />
              </button>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Featured Faculties */}
      <section style={{marginBottom: '4rem'}}>
        <h2 className="section-label">Featured Faculties</h2>
        <div className="faculty-layout">
          <motion.div 
            className="faculty-image-wrap"
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <img src="https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=800" alt="AI Faculty" className="faculty-image" />
            <div className="faculty-image__overlay" />
            <div className="faculty-glass-card">
              <h3 className="faculty-glass-card__title">{facultyTitle}</h3>
              <p className="faculty-glass-card__desc">{facultyDesc}</p>
            </div>
          </motion.div>

          <motion.div 
            className="micro-creds"
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <h3 className="micro-creds__heading">Micro-Credentials &amp; Certificates</h3>
            <p className="micro-creds__desc">Specialized, intensive programs designed to rapidly equip you with cutting-edge skills.</p>
            <div className="micro-creds__list">
              {microCredentials.map((cred: any) => (
                <div key={cred.id} className="micro-cred-item">
                  <span className="micro-cred-item__name">{cred.title}</span>
                  <span className="micro-cred-item__arrow">→</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
