import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsString, Min, MinLength } from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'Wireless Mouse' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ example: 'Electronics' })
  @IsString()
  @MinLength(2)
  category: string;

  @ApiProperty({ example: 29.99, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @ApiProperty({ example: 120, minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stockQuantity: number;
}
