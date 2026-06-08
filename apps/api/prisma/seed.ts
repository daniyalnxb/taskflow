import { PrismaClient, TeamRole, TaskStatus, TaskPriority } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Clean existing data (order matters due to foreign keys)
  await prisma.taskLabel.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.label.deleteMany();
  await prisma.project.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Password123!', 12);

  // Create users
  const alice = await prisma.user.create({
    data: {
      email: 'alice@example.com',
      name: 'Alice Johnson',
      passwordHash,
    },
  });

  const bob = await prisma.user.create({
    data: {
      email: 'bob@example.com',
      name: 'Bob Smith',
      passwordHash,
    },
  });

  // Create team with transaction
  const team = await prisma.$transaction(async (tx) => {
    const newTeam = await tx.team.create({
      data: {
        name: 'Acme Engineering',
        slug: 'acme-engineering',
        ownerId: alice.id,
      },
    });

    await tx.teamMember.createMany({
      data: [
        { userId: alice.id, teamId: newTeam.id, role: TeamRole.owner },
        { userId: bob.id, teamId: newTeam.id, role: TeamRole.member },
      ],
    });

    return newTeam;
  });

  // Create project
  const project = await prisma.project.create({
    data: {
      name: 'Website Redesign',
      description: 'Redesign the company website',
      teamId: team.id,
      ownerId: alice.id,
    },
  });

  // Create labels
  const bugLabel = await prisma.label.create({
    data: { name: 'Bug', color: '#EF4444', teamId: team.id },
  });

  // Create sample tasks
  await prisma.task.createMany({
    data: [
      {
        title: 'Set up CI/CD pipeline',
        status: TaskStatus.done,
        priority: TaskPriority.high,
        projectId: project.id,
        reporterId: alice.id,
        assigneeId: alice.id,
        position: 1,
      },
      {
        title: 'Design new homepage mockups',
        status: TaskStatus.in_progress,
        priority: TaskPriority.urgent,
        projectId: project.id,
        reporterId: alice.id,
        assigneeId: bob.id,
        position: 2,
      },
      {
        title: 'Fix navigation bug on mobile',
        status: TaskStatus.todo,
        priority: TaskPriority.high,
        projectId: project.id,
        reporterId: bob.id,
        position: 3,
      },
    ],
  });

  console.log('✅ Seed complete');
  console.log(`   Users: alice@example.com / bob@example.com`);
  console.log(`   Password: Password123!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
  