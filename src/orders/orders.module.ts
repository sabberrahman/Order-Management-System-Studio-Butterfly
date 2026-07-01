import { Module } from '@nestjs/common';
import { OrderIdModule } from '../order-id/order-id.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [OrderIdModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
