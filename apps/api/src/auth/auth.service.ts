import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { AuthUser, LoginResponse } from '@scoutbook/types';
import { UsersService } from '@api/users/users.service.js';
import { LoginDto } from '@api/auth/dto/login.dto.js';
import { RegisterDto } from '@api/auth/dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthUser> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.usersService.create({
      email: dto.email,
      passwordHash,
      role: dto.role,
      status: 'PENDING',
    });

    return this.toAuthUser(user);
  }

  async login(dto: LoginDto): Promise<LoginResponse> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account pending approval');
    }

    const authUser = this.toAuthUser(user);
    const accessToken = await this.jwtService.signAsync({
      sub: authUser.id,
      email: authUser.email,
      role: authUser.role,
    });

    return { accessToken, user: authUser };
  }

  async me(userId: number): Promise<AuthUser> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account pending approval');
    }
    return this.toAuthUser(user);
  }

  private toAuthUser(user: {
    id: number;
    email: string;
    role: AuthUser['role'];
  }): AuthUser {
    return { id: user.id, email: user.email, role: user.role };
  }
}
