import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { DocsSyncAuthMode } from '@scoutbook/types';

/** Multi-repo Project with per-repo Docs Sync credentials (RFC 0043). */
@Entity()
export class Project {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 80 })
  name!: string;

  @Column({ length: 300 })
  repoUrl!: string;

  @Column({
    type: 'enum',
    enum: ['PAT', 'GITHUB_APP'],
    default: 'PAT',
  })
  authMode!: DocsSyncAuthMode;

  /** PAT ciphertext, or empty string in GitHub App mode (no TEXT default — MySQL). */
  @Column({ type: 'text' })
  encryptedToken!: string;

  @Column({ type: 'text', nullable: true })
  encryptedPrivateKey!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  githubAppId!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  githubInstallationId!: string | null;

  @Column({ length: 4, default: '' })
  tokenLastFour!: string;

  @Column()
  updatedByUserId!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ type: 'datetime', nullable: true })
  lastSyncAt!: Date | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  lastPrUrl!: string | null;
}
