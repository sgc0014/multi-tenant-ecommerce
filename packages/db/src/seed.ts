import { PrismaClient, PlanName } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Seed Plans
  const plans = [
    {
      name: PlanName.FREE,
      displayName: "Free",
      description: "Get started with your online store",
      price: 0,
      maxProducts: 10,
      maxOrders: 50,
      maxStaff: 1,
      customDomain: false,
      analyticsAccess: false,
      apiAccess: false,
      emailMarketing: false,
      prioritySupport: false,
      customTheme: false,
      abandonedCart: false,
    },
    {
      name: PlanName.STARTER,
      displayName: "Starter",
      description: "Perfect for small businesses",
      price: 29,
      yearlyPrice: 290,
      maxProducts: 100,
      maxOrders: -1,
      maxStaff: 3,
      customDomain: true,
      analyticsAccess: true,
      apiAccess: false,
      emailMarketing: false,
      prioritySupport: false,
      customTheme: true,
      abandonedCart: false,
    },
    {
      name: PlanName.GROWTH,
      displayName: "Growth",
      description: "Scale your ecommerce business",
      price: 79,
      yearlyPrice: 790,
      maxProducts: 1000,
      maxOrders: -1,
      maxStaff: 10,
      customDomain: true,
      analyticsAccess: true,
      apiAccess: true,
      emailMarketing: true,
      prioritySupport: false,
      customTheme: true,
      abandonedCart: true,
    },
    {
      name: PlanName.ENTERPRISE,
      displayName: "Enterprise",
      description: "For high-volume merchants",
      price: 299,
      yearlyPrice: 2990,
      maxProducts: -1,
      maxOrders: -1,
      maxStaff: -1,
      customDomain: true,
      analyticsAccess: true,
      apiAccess: true,
      emailMarketing: true,
      prioritySupport: true,
      customTheme: true,
      abandonedCart: true,
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { name: plan.name },
      update: plan,
      create: plan,
    });
  }

  console.log("Plans seeded.");

  // Seed platform admin
  await prisma.platformAdmin.upsert({
    where: { email: "admin@yoursaas.com" },
    update: {},
    create: {
      email: "admin@yoursaas.com",
      name: "Platform Admin",
      password: "$2b$12$placeholder_hash", // change before use
      isSuperAdmin: true,
    },
  });

  console.log("Platform admin seeded.");
  console.log("Seeding complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
