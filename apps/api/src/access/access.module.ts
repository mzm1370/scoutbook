import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessController } from '@api/access/access.controller.js';
import { AccessService } from '@api/access/access.service.js';
import { AccessPolicy } from '@api/access/entities/access-policy.entity.js';
import { UserProjectAccess } from '@api/access/entities/user-project-access.entity.js';
import { AuthModule } from '@api/auth/auth.module.js';
import { Project } from '@api/docs-sync/entities/project.entity.js';
import { User } from '@api/users/entities/user.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccessPolicy, UserProjectAccess, User, Project]),
    forwardRef(() => AuthModule),
  ],
  controllers: [AccessController],
  providers: [AccessService],
  exports: [AccessService],
})
export class AccessModule {}
