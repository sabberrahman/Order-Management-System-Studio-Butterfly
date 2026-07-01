import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { getPagination, paginatedResponse } from '../common/utils/pagination';
import { OrderIdService } from '../order-id/order-id.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderQueryDto } from './dto/order-query.dto';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderIdService: OrderIdService,
  ) {}

  async create(userId: string, dto: CreateOrderDto, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existing = await this.findByIdempotencyKey(idempotencyKey, userId);
      if (existing) return existing;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const items = await this.loadAndReserveProducts(tx, dto);
        const primary = items[0].product;
        const createdAt = new Date();
        const orderId = await this.orderIdService.generate(tx, {
          category: primary.category,
          productName: primary.name,
          userId,
          createdAt,
        });
        const totalAmount = items.reduce(
          (sum, item) => sum.add(item.lineTotal),
          new Prisma.Decimal(0),
        );

        return tx.order.create({
          data: {
            orderId,
            userId,
            idempotencyKey,
            totalAmount,
            status: OrderStatus.PENDING,
            createdAt,
            items: {
              create: items.map((item) => ({
                productId: item.product.id,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                lineTotal: item.lineTotal,
              })),
            },
          },
          include: this.includeOrderRelations(),
        });
      });
    } catch (error) {
      if (this.isUniqueConstraint(error) && idempotencyKey) {
        const existing = await this.findByIdempotencyKey(idempotencyKey, userId);
        if (existing) return existing;
      }
      throw error;
    }
  }

  async findAll(userId: string, query: OrderQueryDto) {
    const where: Prisma.OrderWhereInput = {
      userId,
      ...(query.status ? { status: query.status } : {}),
    };
    const { skip, take } = getPagination(query.page, query.limit);
    const orderBy = { [query.sortBy ?? 'createdAt']: query.sortOrder };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip,
        take,
        orderBy,
        include: this.includeOrderRelations(),
      }),
      this.prisma.order.count({ where }),
    ]);

    return paginatedResponse(data, total, query.page, query.limit);
  }

  async findOne(userId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, userId },
      include: this.includeOrderRelations(),
    });
    if (!order) {
      throw new NotFoundException('Order was not found.');
    }
    return order;
  }

  async updateStatus(userId: string, id: string, status: OrderStatus) {
    const order = await this.findOne(userId, id);
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cancelled orders cannot be updated.');
    }
    if (order.status === OrderStatus.DELIVERED) {
      throw new BadRequestException('Delivered orders cannot be updated.');
    }
    if (status === OrderStatus.CANCELLED) {
      return this.cancel(userId, id);
    }

    return this.prisma.order.update({
      where: { id },
      data: { status },
      include: this.includeOrderRelations(),
    });
  }

  async cancel(userId: string, id: string) {
    const order = await this.findOne(userId, id);
    const nonCancellableStatuses: OrderStatus[] = [OrderStatus.SHIPPED, OrderStatus.DELIVERED];
    if (nonCancellableStatuses.includes(order.status)) {
      throw new BadRequestException('Orders cannot be cancelled after shipping.');
    }
    if (order.status === OrderStatus.CANCELLED) {
      return order;
    }

    return this.prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stockQuantity: { increment: item.quantity } },
        });
      }

      return tx.order.update({
        where: { id },
        data: { status: OrderStatus.CANCELLED },
        include: this.includeOrderRelations(),
      });
    });
  }

  private async findByIdempotencyKey(idempotencyKey: string, userId: string) {
    return this.prisma.order.findFirst({
      where: { idempotencyKey, userId },
      include: this.includeOrderRelations(),
    });
  }

  private async loadAndReserveProducts(tx: Prisma.TransactionClient, dto: CreateOrderDto) {
    const quantities = new Map<string, number>();
    for (const item of dto.items) {
      quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
    }

    const reserved: Array<{
      product: { id: string; name: string; category: string; price: Prisma.Decimal };
      quantity: number;
      unitPrice: Prisma.Decimal;
      lineTotal: Prisma.Decimal;
    }> = [];

    for (const [productId, quantity] of quantities.entries()) {
      const product = await tx.product.findFirst({
        where: { id: productId, deletedAt: null },
        select: { id: true, name: true, category: true, price: true, stockQuantity: true },
      });

      if (!product) {
        throw new NotFoundException(`Product ${productId} was not found.`);
      }

      const update = await tx.product.updateMany({
        where: { id: productId, deletedAt: null, stockQuantity: { gte: quantity } },
        data: { stockQuantity: { decrement: quantity } },
      });

      if (update.count !== 1) {
        throw new ConflictException(`Insufficient stock for ${product.name}.`);
      }

      reserved.push({
        product,
        quantity,
        unitPrice: product.price,
        lineTotal: product.price.mul(quantity),
      });
    }

    return reserved;
  }

  private includeOrderRelations() {
    return {
      items: {
        include: {
          product: {
            select: { id: true, name: true, category: true, price: true },
          },
        },
      },
    };
  }

  private isUniqueConstraint(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }
}
