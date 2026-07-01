import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthController } from '../src/auth/auth.controller';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { OrdersController } from '../src/orders/orders.controller';
import { ProductsController } from '../src/products/products.controller';
import { AuthService } from '../src/auth/auth.service';
import { OrdersService } from '../src/orders/orders.service';
import { ProductsService } from '../src/products/products.service';

describe('HTTP API (e2e)', () => {
  let app: INestApplication;
  const authService = {
    register: jest.fn().mockResolvedValue({ accessToken: 'token', user: { id: 'u1' } }),
    login: jest.fn().mockResolvedValue({ accessToken: 'token', user: { id: 'u1' } }),
  };
  const productsService = {
    create: jest.fn().mockResolvedValue({ id: 'p1', name: 'Wireless Mouse' }),
    findAll: jest.fn().mockResolvedValue({ data: [], meta: { total: 0 } }),
    findOne: jest.fn().mockResolvedValue({ id: 'p1' }),
    update: jest.fn().mockResolvedValue({ id: 'p1' }),
    remove: jest.fn().mockResolvedValue({ id: 'p1', deletedAt: new Date() }),
  };
  const ordersService = {
    create: jest.fn().mockResolvedValue({ id: 'o1', orderId: 'ELE-WIR-260701-0001-A7F2' }),
    findAll: jest.fn().mockResolvedValue({ data: [], meta: { total: 0 } }),
    findOne: jest.fn().mockResolvedValue({ id: 'o1' }),
    updateStatus: jest.fn().mockResolvedValue({ id: 'o1' }),
    cancel: jest.fn().mockResolvedValue({ id: 'o1', status: 'CANCELLED' }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController, ProductsController, OrdersController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: ProductsService, useValue: productsService },
        { provide: OrdersService, useValue: ordersService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context) => {
          context.switchToHttp().getRequest().user = { id: 'u1', email: 'test@example.com' };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers a user', () => {
    return request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'test@example.com', name: 'Test User', password: 'password123' })
      .expect(201)
      .expect(({ body }) => expect(body.accessToken).toBe('token'));
  });

  it('rejects invalid product payloads', () => {
    return request(app.getHttpServer())
      .post('/products')
      .send({ name: 'x', category: 'E', price: -1, stockQuantity: -1 })
      .expect(400);
  });

  it('creates an order with idempotency key header', () => {
    return request(app.getHttpServer())
      .post('/orders')
      .set('Idempotency-Key', 'retry-key-1')
      .send({ items: [{ productId: 'p1', quantity: 1 }] })
      .expect(201)
      .expect(() =>
        expect(ordersService.create).toHaveBeenCalledWith(
          'u1',
          { items: [{ productId: 'p1', quantity: 1 }] },
          'retry-key-1',
        ),
      );
  });
});
