import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class ProductQueryDto extends IntersectionType(PaginationQueryDto) {
  @ApiPropertyOptional({ example: 'Electronics' })
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({ example: 'wireless' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ enum: ['createdAt', 'name', 'category', 'price', 'stockQuantity'] })
  @IsIn(['createdAt', 'name', 'category', 'price', 'stockQuantity'])
  @IsOptional()
  sortBy?: string = 'createdAt';
}
