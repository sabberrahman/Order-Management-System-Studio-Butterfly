import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';

type TransactionClient = Prisma.TransactionClient;

@Injectable()
export class OrderIdService {
  async generate(
    tx: TransactionClient,
    input: { category: string; productName: string; userId: string; createdAt?: Date },
  ): Promise<string> {
    const createdAt = input.createdAt ?? new Date();
    const categoryCode = this.toCode(input.category);
    const productCode = this.toCode(input.productName);
    const dateCode = this.toDateCode(createdAt);
    const scope = `${categoryCode}-${productCode}-${dateCode}`;

    const sequence = await tx.orderSequence.upsert({
      where: { scope },
      create: { scope, value: 1 },
      update: { value: { increment: 1 } },
    });

    return [
      categoryCode,
      productCode,
      dateCode,
      sequence.value.toString().padStart(4, '0'),
      this.userCode(input.userId),
    ].join('-');
  }

  toCode(value: string): string {
    const normalized = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (normalized || 'XXX').slice(0, 3).padEnd(3, 'X');
  }

  private toDateCode(date: Date): string {
    const year = date.getUTCFullYear().toString().slice(-2);
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private userCode(userId: string): string {
    return createHash('sha256').update(userId).digest('hex').slice(0, 4).toUpperCase();
  }
}
