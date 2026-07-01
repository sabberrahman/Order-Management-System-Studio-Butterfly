import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existingProducts = await prisma.product.count();
  if (existingProducts > 0) {
    console.log('Seed skipped because products already exist.');
    return;
  }

  const products = [
    { name: 'Wireless Mouse', category: 'Electronics', price: '29.99', stockQuantity: 120 },
    { name: 'Mechanical Keyboard', category: 'Electronics', price: '89.5', stockQuantity: 75 },
    { name: 'Office Notebook', category: 'Stationery', price: '4.25', stockQuantity: 300 },
    { name: 'Desk Lamp', category: 'Home', price: '39.0', stockQuantity: 60 },
  ];

  for (const product of products) {
    await prisma.product.create({ data: product });
  }

  console.log(`Seeded ${products.length} products.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
