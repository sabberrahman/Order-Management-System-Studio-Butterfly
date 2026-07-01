import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const usersService = {
    create: jest.fn(),
    findByEmail: jest.fn(),
  };
  const jwtService = { sign: jest.fn().mockReturnValue('jwt-token') } as unknown as JwtService;
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(usersService as any, jwtService);
  });

  it('registers a user with a hashed password', async () => {
    usersService.create.mockResolvedValue({ id: '1', email: 'test@example.com', name: 'Test' });

    const result = await service.register({
      email: 'TEST@example.com',
      name: 'Test',
      password: 'password123',
    });

    expect(usersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'test@example.com',
        passwordHash: expect.any(String),
      }),
    );
    const passwordHash = usersService.create.mock.calls[0][0].passwordHash;
    expect(await bcrypt.compare('password123', passwordHash)).toBe(true);
    expect(result.accessToken).toBe('jwt-token');
  });

  it('rejects invalid login credentials', async () => {
    usersService.findByEmail.mockResolvedValue(null);

    await expect(
      service.login({ email: 'missing@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
