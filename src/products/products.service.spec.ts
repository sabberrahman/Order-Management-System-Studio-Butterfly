import { NotFoundException } from '@nestjs/common';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const prisma = {
    product: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  let service: ProductsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ProductsService(prisma as any);
  });

  it('throws when a product is missing', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a product with the expected fields', async () => {
    const product = { id: 'p1', name: 'Mouse' };
    prisma.product.create.mockResolvedValue(product);

    await expect(
      service.create({
        name: 'Mouse',
        category: 'Electronics',
        price: 10,
        stockQuantity: 5,
      }),
    ).resolves.toBe(product);
  });
});
