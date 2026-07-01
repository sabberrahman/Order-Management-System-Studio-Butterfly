import { Module } from '@nestjs/common';
import { OrderIdService } from './order-id.service';

@Module({
  providers: [OrderIdService],
  exports: [OrderIdService],
})
export class OrderIdModule {}
