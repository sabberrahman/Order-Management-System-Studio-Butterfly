import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class OrderQueryDto extends IntersectionType(PaginationQueryDto) {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  @IsOptional()
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: ['createdAt', 'updatedAt', 'status', 'totalAmount'] })
  @IsIn(['createdAt', 'updatedAt', 'status', 'totalAmount'])
  @IsOptional()
  sortBy?: string = 'createdAt';
}
