import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@api/auth/auth.service.js';

describe('AuthService (RFC 0046)', () => {
  const usersService = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  };
  const jwtService = {
    signAsync: vi.fn().mockResolvedValue('jwt-token'),
  };

  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(usersService as never, jwtService as never);
  });

  it('login rejects pending accounts', async () => {
    usersService.findByEmail.mockResolvedValue({
      id: 2,
      email: 'po@x.com',
      passwordHash: await import('bcrypt').then((b) =>
        b.hash('password1', 10),
      ),
      role: 'PO',
      status: 'PENDING',
    });

    await expect(
      service.login({ email: 'po@x.com', password: 'password1' }),
    ).rejects.toMatchObject({
      message: 'Account pending approval',
    });
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('login succeeds for ACTIVE users', async () => {
    const bcrypt = await import('bcrypt');
    usersService.findByEmail.mockResolvedValue({
      id: 1,
      email: 'admin@scoutbook.local',
      passwordHash: await bcrypt.hash('admin123', 10),
      role: 'ADMIN',
      status: 'ACTIVE',
    });

    const result = await service.login({
      email: 'admin@scoutbook.local',
      password: 'admin123',
    });
    expect(result.accessToken).toBe('jwt-token');
    expect(result.user.role).toBe('ADMIN');
  });

  it('register creates PENDING user without issuing JWT', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockResolvedValue({
      id: 3,
      email: 'dev@x.com',
      role: 'DEVELOPER',
      status: 'PENDING',
    });

    const user = await service.register({
      email: 'dev@x.com',
      password: 'password1',
      role: 'DEVELOPER',
    });
    expect(user.email).toBe('dev@x.com');
    expect(usersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'dev@x.com',
        role: 'DEVELOPER',
        status: 'PENDING',
      }),
    );
  });

  it('me rejects pending', async () => {
    usersService.findById.mockResolvedValue({
      id: 2,
      email: 'po@x.com',
      role: 'PO',
      status: 'PENDING',
    });
    await expect(service.me(2)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
