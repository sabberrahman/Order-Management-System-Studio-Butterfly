import { OrderIdService } from './order-id.service';

describe('OrderIdService', () => {
  const service = new OrderIdService();

  it('normalizes product and category codes', () => {
    expect(service.toCode('Electronics')).toBe('ELE');
    expect(service.toCode('wire stand')).toBe('WIR');
    expect(service.toCode('!')).toBe('XXX');
  });

  it('generates the documented order ID format', async () => {
    const tx = {
      orderSequence: {
        upsert: jest.fn().mockResolvedValue({ value: 12 }),
      },
    } as any;

    const orderId = await service.generate(tx, {
      category: 'Electronics',
      productName: 'Wireless Mouse',
      userId: 'user-123',
      createdAt: new Date('2026-07-01T00:00:00.000Z'),
    });

    expect(orderId).toMatch(/^ELE-WIR-260701-0012-[A-F0-9]{4}$/);
    expect(tx.orderSequence.upsert).toHaveBeenCalledWith({
      where: { scope: 'ELE-WIR-260701' },
      create: { scope: 'ELE-WIR-260701', value: 1 },
      update: { value: { increment: 1 } },
    });
  });
});
