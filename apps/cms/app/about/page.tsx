import React from 'react';
import * as motion from 'framer-motion/client';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fetchTeam() {
  const res = await fetch('http://localhost:3001/api/v1/team', { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return data.teamMembers || [];
}

export default async function AboutPage() {
  const team = await fetchTeam();
  const settings = await prisma.siteSettings.findMany();
  const getSetting = (key: string, fallback: string) => 
    settings.find(s => s.key === key)?.value || fallback;

  const aboutTitle = getSetting('aboutTitle', 'The Pursuit of <br/><span className="about-statement__accent">Atmospheric Clarity.</span>');
  const aboutBody = getSetting('aboutBody', 'Knowledge University was founded on the principle that academic research should not be confined to dusty archives or inaccessible journals. We are digital curators, dedicated to transforming complex scholarly insights into beautifully articulated, widely accessible knowledge.');
  const aboutBodySecondary = getSetting('aboutBodySecondary', 'Our editorial approach rejects the rigid, clinical aesthetic typical of institutional platforms. Instead, we embrace a philosophy we call "The Modern Scholar"—where information breathes, typography guides the eye, and the digital reading experience feels as premium as a physical journal.');

  return (
    <div className="page-container page-container--wide">
      {/* Statement */}
      <section className="about-statement">
        <motion.h1 
          className="about-statement__title"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          dangerouslySetInnerHTML={{ __html: aboutTitle }}
        >
        </motion.h1>
        <div className="about-statement__grid">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <h3 className="section-label">Statement of Purpose</h3>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            <p className="about-statement__body">
              {aboutBody}
            </p>
            <p className="about-statement__body-secondary">
              {aboutBodySecondary}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Team */}
      <section className="about-team">
        <motion.div 
          className="about-team__header"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <h2 className="about-team__heading">Editorial Faculty</h2>
          <p className="about-team__desc">The curators behind our publications. A dedicated team ensuring academic rigor meets editorial elegance.</p>
        </motion.div>
        <div className="about-team__list">
          {team.map((member: any, index: number) => (
            <motion.div 
              key={member.id} 
              className="team-card"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
            >
              <div className="team-card__avatar">
                {member.name.split(' ').map((n: string) => n[0]).join('').substring(0,2)}
              </div>
              <div className="team-card__info">
                <h3 className="team-card__name">{member.name}</h3>
                <p className="team-card__title">{member.title}</p>
                <p className="team-card__role">{member.role}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Contact Form */}
      <section className="about-contact">
        <div className="about-contact__glow" />
        <motion.div 
          className="about-contact__card"
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
        >
          <h2 className="about-contact__heading">Academic Inquiries</h2>
          <p className="about-contact__desc">Reach out to our editorial board for submission guidelines, research partnerships, or general inquiries.</p>
          <form className="about-contact__form">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input type="text" className="form-input" />
              </div>
              <div className="form-group">
                <label className="form-label">Institution / Affiliation</label>
                <input type="text" className="form-input" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" />
            </div>
            <div className="form-group">
              <label className="form-label">Inquiry Details</label>
              <textarea rows={4} className="form-textarea" />
            </div>
            <button type="submit" className="btn-primary">Submit Inquiry</button>
          </form>
        </motion.div>
      </section>
    </div>
  );
}
