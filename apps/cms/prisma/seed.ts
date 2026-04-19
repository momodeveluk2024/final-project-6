import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing old data...');
  await prisma.teamMember.deleteMany();
  await prisma.program.deleteMany();
  await prisma.seminar.deleteMany();
  await prisma.researchTopic.deleteMany();
  await prisma.publication.deleteMany();

  console.log('Seeding team members...');
  await prisma.teamMember.createMany({
    data: [
      { name: 'Dr. Evelyn Hayes', title: 'Editor-in-Chief & Professor of Ethics', role: 'editor', order: 1 },
      { name: 'Prof. Marcus Thorne', title: 'Senior Curator of Technology', role: 'curator', order: 2 },
      { name: 'Dr. Alara Vance', title: 'Director of Publications', role: 'director', order: 3 },
    ],
  });

  console.log('Seeding programs...');
  await prisma.program.createMany({
    data: [
      { title: 'Advanced AI Ethics', description: 'Exploring the moral frameworks of autonomous systems.', category: 'TECHNOLOGY', type: 'degree', order: 1 },
      { title: 'Quantum Materials', description: 'Investigating next-generation conductive properties.', category: 'PHYSICS', type: 'degree', order: 2 },
      { title: 'Sociology of Digital Networks', description: 'Understanding human connection in the modern age.', category: 'SOCIAL SCIENCES', type: 'degree', order: 3 },
      { title: 'Neural Networks', description: 'Architecting the future of machine learning.', category: 'COMPUTING', type: 'micro-credential', order: 4 },
      { title: 'Data Ethics', description: 'Navigating privacy in the information era.', category: 'LAW & POLICY', type: 'micro-credential', order: 5 },
    ],
  });

  console.log('Seeding seminars...');
  await prisma.seminar.createMany({
    data: [
      { title: 'The Philosophy of Algorithms', speaker: 'Dr. Linus Vance', date: 'OCT 12', status: 'upcoming' },
      { title: 'Quantum Computing and Cryptography', speaker: 'Prof. Sarah Jenkins', date: 'NOV 04', status: 'upcoming' },
    ],
  });

  console.log('Seeding research topics...');
  await prisma.researchTopic.createMany({
    data: [
      { name: 'Artificial Intelligence' },
      { name: 'Ethics' },
      { name: 'Quantum Computing' },
      { name: 'Sociology' },
      { name: 'Linguistics' },
      { name: 'Architecture' },
    ],
  });

  console.log('Seeding publications...');
  await prisma.publication.createMany({
    data: [
      { title: 'The Neural Archeology of Language', author: 'Dr. Helena Vane', date: 'NOV 2024', topic: 'Linguistics', imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&q=80&w=600' },
      { title: 'Quantum Entanglement in Macroscopic Systems', author: 'Prof. Arthur Pendelton', date: 'OCT 2024', topic: 'Physics', imageUrl: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&q=80&w=600' },
    ],
  });

  console.log('Seeding complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
