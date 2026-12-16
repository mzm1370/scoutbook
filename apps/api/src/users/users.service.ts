import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { In, Not, Repository } from 'typeorm';
import type {
  BulkDeleteUsersResult,
  ManagedUser,
  PaginatedUsers,
  UpdateManagedUserRequest,
  UserAccountStatus,
  UserRole,
} from '@scoutbook/types';
import { User } from '@api/users/entities/user.entity.js';

export const SEED_ADMIN_EMAIL = 'admin@scoutbook.local';
/** Min 8 chars — matches login form + Register/Login DTO (RFC 0001 / 0046). */
export const SEED_ADMIN_PASSWORD = 'admin123';

const DEFAULT_PAGE_SIZE = 10;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureSeedAdmin();
  }

  create(data: {
    email: string;
    passwordHash: string;
    role: UserRole;
    name?: string;
    status?: UserAccountStatus;
  }): Promise<User> {
    const user = this.usersRepo.create({
      ...data,
      name: data.name?.trim() || '',
      status: data.status ?? 'PENDING',
    });
    return this.usersRepo.save(user);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepo.findOneBy({ email });
  }

  findById(id: number): Promise<User | null> {
    return this.usersRepo.findOneBy({ id });
  }

  async listManaged(opts?: {
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedUsers> {
    const page = Math.max(1, opts?.page ?? 1);
    const pageSize = Math.min(
      100,
      Math.max(1, opts?.pageSize ?? DEFAULT_PAGE_SIZE),
    );
    const [rows, total] = await this.usersRepo.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return {
      items: rows.map((u) => this.toManaged(u)),
      page,
      pageSize,
      total,
      totalPages,
    };
  }

  async updateStatus(
    id: number,
    status: UserAccountStatus,
  ): Promise<ManagedUser> {
    const user = await this.requireUser(id);
    if (user.role === 'ADMIN' && status !== 'ACTIVE') {
      await this.assertNotLastActiveAdmin(user.id);
    }
    user.status = status;
    const saved = await this.usersRepo.save(user);
    return this.toManaged(saved);
  }

  async updateManaged(
    id: number,
    patch: UpdateManagedUserRequest,
    actorId: number,
  ): Promise<ManagedUser> {
    const user = await this.requireUser(id);
    const nextRole = patch.role ?? user.role;

    if (user.role === 'ADMIN' && nextRole !== 'ADMIN') {
      await this.assertNotLastActiveAdmin(user.id);
    }
    if (id === actorId && nextRole !== 'ADMIN' && user.role === 'ADMIN') {
      await this.assertNotLastActiveAdmin(user.id);
    }

    if (patch.email != null) {
      const email = patch.email.trim().toLowerCase();
      if (email !== user.email) {
        const taken = await this.findByEmail(email);
        if (taken && taken.id !== user.id) {
          throw new ConflictException('Email already registered');
        }
        user.email = email;
      }
    }

    if (patch.name != null) {
      user.name = patch.name.trim();
    }

    if (patch.role != null) {
      user.role = patch.role;
    }

    const saved = await this.usersRepo.save(user);
    return this.toManaged(saved);
  }

  async changePassword(
    id: number,
    input: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    },
  ): Promise<ManagedUser> {
    const user = await this.requireUser(id);

    if (input.newPassword !== input.confirmPassword) {
      throw new BadRequestException(
        'New password and confirmation do not match',
      );
    }
    if (input.newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const currentOk = await bcrypt.compare(
      input.currentPassword,
      user.passwordHash,
    );
    if (!currentOk) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }

    user.passwordHash = await bcrypt.hash(input.newPassword, 10);
    const saved = await this.usersRepo.save(user);
    return this.toManaged(saved);
  }

  async deleteManaged(id: number, actorId: number): Promise<void> {
    const user = await this.requireUser(id);
    if (id === actorId) {
      throw new BadRequestException('Cannot delete your own account');
    }
    if (user.role === 'ADMIN' && user.status === 'ACTIVE') {
      await this.assertNotLastActiveAdmin(user.id);
    }
    await this.usersRepo.remove(user);
  }

  async bulkDelete(
    ids: number[],
    actorId: number,
  ): Promise<BulkDeleteUsersResult> {
    const uniqueIds = [...new Set(ids.filter((id) => id !== actorId))];
    if (uniqueIds.length === 0) {
      throw new BadRequestException('No deletable users selected');
    }

    const rows = await this.usersRepo.findBy({ id: In(uniqueIds) });
    if (rows.length === 0) {
      return { deleted: 0, skipped: uniqueIds.length };
    }

    const activeAdminCount = await this.usersRepo.count({
      where: { role: 'ADMIN', status: 'ACTIVE' },
    });
    const deletable: User[] = [];
    let skipped = ids.length - uniqueIds.length; // self

    for (const row of rows) {
      const isLastAdmin =
        row.role === 'ADMIN' &&
        row.status === 'ACTIVE' &&
        activeAdminCount <= 1;
      if (isLastAdmin) {
        skipped += 1;
        continue;
      }
      deletable.push(row);
    }
    skipped += uniqueIds.length - rows.length; // missing ids

    if (deletable.length === 0) {
      throw new BadRequestException(
        'Nothing deleted — cannot remove the last ADMIN or your own account',
      );
    }

    await this.usersRepo.remove(deletable);
    return { deleted: deletable.length, skipped };
  }

  private async requireUser(id: number): Promise<User> {
    const user = await this.usersRepo.findOneBy({ id });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private async assertNotLastActiveAdmin(userId: number): Promise<void> {
    const otherAdmins = await this.usersRepo.count({
      where: {
        role: 'ADMIN',
        status: 'ACTIVE',
        id: Not(userId),
      },
    });
    if (otherAdmins === 0) {
      throw new BadRequestException('Cannot remove the last ADMIN');
    }
  }

  private async ensureSeedAdmin(): Promise<void> {
    const passwordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);
    const existing = await this.findByEmail(SEED_ADMIN_EMAIL);
    if (existing) {
      existing.role = 'ADMIN';
      existing.status = 'ACTIVE';
      existing.name = existing.name?.trim() || 'Admin';
      existing.passwordHash = passwordHash;
      await this.usersRepo.save(existing);
      this.logger.log(`Ensured seed admin ${SEED_ADMIN_EMAIL}`);
      return;
    }
    await this.create({
      email: SEED_ADMIN_EMAIL,
      name: 'Admin',
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    this.logger.log(`Seeded ADMIN ${SEED_ADMIN_EMAIL}`);
  }

  private toManaged(user: User): ManagedUser {
    return {
      id: user.id,
      name: user.name ?? '',
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
