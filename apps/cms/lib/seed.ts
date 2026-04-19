import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.errorLog.deleteMany();
  await prisma.media.deleteMany();
  await prisma.post.deleteMany();

  await prisma.post.createMany({
    data: [
      {
        slug: 'shaping-future-research',
        title: 'Shaping the Future of Academic Research',
        summary: 'Explore how modern AI technologies are revolutionizing the way we conduct and publish academic research in the digital age.',
        content: 'Academic research is undergoing a fundamental shift. With the advent of large language models and automated data synthesis, scholars are now able to process vast quantities of information at unprecedented speeds. Our university is at the forefront of this digital transformation, ensuring that traditional scholarly rigor meets modern technological efficiency.',
        imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&q=80&w=2070',
        status: 'published',
        author: 'Dr. Mustafa Zuhaer',
        isHero: true,
        createdBy: 'human',
      },
      {
        slug: 'mcp-integration-guide',
        title: 'The Power of Model Context Protocol',
        summary: 'A deep dive into how MCP is creating a universal standard for AI-to-tool communication, simplifying the development of agentic systems.',
        content: 'MCP is a standard that lets AI agents discover and safely call tools exposed by an application. Think of it as a USB-C cable for AI: the same port fits every device. By implementing MCP, we allow our CMS to be "agent-ready", meaning AI assistants can navigate, edit, and manage content with the same precision as a human administrator.',
        imageUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&q=80&w=2070',
        status: 'published',
        author: 'Ahmed Mohammad',
        isHero: true,
        createdBy: 'human',
      },
      {
        slug: 'graduation-project-2026',
        title: 'Graduation Project: The Agentic CMS',
        summary: 'Highlighting the innovative work of our Computer Science students in building a fully integrated AI-driven content management system.',
        content: 'We are building a three-process system where a chat host talks to Claude and Gemini, those models use MCP to control this very blog. This project demonstrates the potential of "Skills Agents" – specialized AI personas that can be invoked to perform complex tasks within the CMS environment, from content auditing to SEO optimization.',
        imageUrl: 'https://images.unsplash.com/photo-1523240715639-99a8653ca63d?auto=format&fit=crop&q=80&w=2069',
        status: 'published',
        author: 'Solin Youns',
        isHero: true,
        createdBy: 'human',
      },
    ],
  });

  await prisma.errorLog.createMany({
    data: [
      {
        level: 'warn',
        message: 'Slow query detected: /wp-json/wp/v2/posts took 1824ms',
        source: 'core',
      },
      {
        level: 'fatal',
        message:
          "Uncaught TypeError: Cannot read properties of undefined (reading 'render') — plugin 'calendar-widget' v2.1.0 after update from v1.9.4",
        source: 'plugin:calendar-widget',
      },
      {
        level: 'error',
        message: 'Failed to generate thumbnail for media #12: ImageMagick not found',
        source: 'core:media',
      },
    ],
  });

  console.log('✓ Seeded 3 posts, 3 error logs (one fatal)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
