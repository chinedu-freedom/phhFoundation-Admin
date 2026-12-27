const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const results = await Promise.all([
    prisma.donation.deleteMany(),
    prisma.volunteerApplication.deleteMany(),
    prisma.partner.deleteMany(),
    prisma.auditLog.deleteMany(),
  ]);
  console.log(
    `Cleared: ${results[0].count} donations, ${results[1].count} volunteers, ${results[2].count} partners, ${results[3].count} audit logs.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
