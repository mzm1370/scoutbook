import { BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from '@api/users/users.service.js';

describe('UsersService (RFC 0046)', () => {
  const usersRepo = {
    create: vi.fn((x) => x),
    save: vi.fn(async (x) => ({
      ...x,
      id: x.id ?? 1,
      createdAt: x.createdAt ?? new Date('2026-01-01T00:00:00.000Z'),
    })),
    findOneBy: vi.fn(),
    find: vi.fn(),
    findAndCount: vi.fn(),
    findBy: vi.fn(),
    remove: vi.fn(async (x) => x),
    count: vi.fn(),
  };

  let service: UsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UsersService(usersRepo as never);
  });

  it('create defaults status to PENDING', async () => {
    await service.create({
      email: 'a@x.com',
      passwordHash: 'hash',
      role: 'PO',
    });
    expect(usersRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING' }),
    );
  });

  it('refuses to deactivate the last ADMIN', async () => {
    usersRepo.findOneBy.mockResolvedValue({
      id: 1,
      email: 'admin@scoutbook.local',
      role: 'ADMIN',
      status: 'ACTIVE',
      createdAt: new Date(),
    });
    usersRepo.count.mockResolvedValue(0);

    await expect(service.updateStatus(1, 'PENDING')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('activates a pending user', async () => {
    usersRepo.findOneBy.mockResolvedValue({
      id: 2,
      email: 'po@x.com',
      role: 'PO',
      status: 'PENDING',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    const result = await service.updateStatus(2, 'ACTIVE');
    expect(result.status).toBe('ACTIVE');
    expect(result.email).toBe('po@x.com');
  });

  it('listManaged paginates with totalPages', async () => {
    usersRepo.findAndCount.mockResolvedValue([
      [
        {
          id: 1,
          email: 'a@x.com',
          role: 'PO',
          status: 'PENDING',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      25,
    ]);
    const result = await service.listManaged({ page: 2, pageSize: 10 });
    expect(usersRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(25);
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(10);
    expect(result.totalPages).toBe(3);
  });

  it('deleteManaged refuses self and last ADMIN', async () => {
    usersRepo.findOneBy.mockResolvedValue({
      id: 1,
      email: 'admin@scoutbook.local',
      role: 'ADMIN',
      status: 'ACTIVE',
      createdAt: new Date(),
    });
    await expect(service.deleteManaged(1, 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    usersRepo.findOneBy.mockResolvedValue({
      id: 2,
      email: 'other@x.com',
      role: 'ADMIN',
      status: 'ACTIVE',
      createdAt: new Date(),
    });
    usersRepo.count.mockResolvedValue(0);
    await expect(service.deleteManaged(2, 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('updateManaged changes name, email, and role', async () => {
    usersRepo.findOneBy
      .mockResolvedValueOnce({
        id: 3,
        name: '',
        email: 'po@x.com',
        role: 'PO',
        status: 'ACTIVE',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      })
      .mockResolvedValueOnce(null); // email uniqueness
    const result = await service.updateManaged(
      3,
      { name: 'Pat', email: 'pat@x.com', role: 'PM' },
      1,
    );
    expect(result.name).toBe('Pat');
    expect(result.email).toBe('pat@x.com');
    expect(result.role).toBe('PM');
  });

  it('changePassword requires current match and confirm', async () => {
    const passwordHash = await bcrypt.hash('oldpass12', 10);
    usersRepo.findOneBy.mockResolvedValue({
      id: 4,
      name: 'Pat',
      email: 'pat@x.com',
      role: 'PO',
      status: 'ACTIVE',
      passwordHash,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      service.changePassword(4, {
        currentPassword: 'wrongpass',
        newPassword: 'newpass12',
        confirmPassword: 'newpass12',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.changePassword(4, {
        currentPassword: 'oldpass12',
        newPassword: 'newpass12',
        confirmPassword: 'mismatch',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const result = await service.changePassword(4, {
      currentPassword: 'oldpass12',
      newPassword: 'newpass12',
      confirmPassword: 'newpass12',
    });
    expect(result.email).toBe('pat@x.com');
    expect(usersRepo.save).toHaveBeenCalled();
  });
});
