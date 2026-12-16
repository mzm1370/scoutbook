import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { UserAccountStatus, UserRole } from '@scoutbook/types';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Display name (Admin edit — RFC 0046). */
  @Column({ type: 'varchar', length: 120, default: '' })
  name!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  passwordHash!: string;

  @Column({
    type: 'enum',
    enum: [
      'ADMIN',
      'PO',
      'PM',
      'DEVELOPER',
      'QA',
      'DESIGNER',
      'TECH_LEAD',
    ],
  })
  role!: UserRole;

  /** PENDING until Admin activates (RFC 0046). Default ACTIVE for legacy rows. */
  @Column({
    type: 'enum',
    enum: ['PENDING', 'ACTIVE'],
    default: 'ACTIVE',
  })
  status!: UserAccountStatus;

  @CreateDateColumn()
  createdAt!: Date;
}
