import { BadRequestException, ConflictException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  const prisma = {
    order: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    product: {
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const orderIdService = {
    generate: jest.fn().mockResolvedValue('ELE-WIR-260701-0001-A7F2'),
  };
  let service: OrdersService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrdersService(prisma as any, orderIdService as any);
  });

  it('blocks status updates for delivered orders', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'o1',
      status: OrderStatus.DELIVERED,
      items: [],
    });

    await expect(service.updateStatus('u1', 'o1', OrderStatus.CONFIRMED)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('blocks cancellation after shipping', async () => {
    prisma.order.findFirst.mockResolvedValue({
      id: 'o1',
      status: OrderStatus.SHIPPED,
      items: [],
    });

    await expect(service.cancel('u1', 'o1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws when stock cannot be reserved', async () => {
    const tx = {
      product: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'p1',
          name: 'Mouse',
          category: 'Electronics',
          price: new Prisma.Decimal(10),
          stockQuantity: 1,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    await expect(
      (service as any).loadAndReserveProducts(tx, {
        items: [{ productId: 'p1', quantity: 2 }],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
