import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { AccessAbilityMatrix, AccessMenuMatrix } from '@scoutbook/types';

/** Singleton row id=1 — menu + feature ability matrices (RFC 0047). */
@Entity()
export class AccessPolicy {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'json' })
  menusJson!: AccessMenuMatrix;

  @Column({ type: 'json', nullable: true })
  abilitiesJson!: AccessAbilityMatrix | null;

  @UpdateDateColumn()
  updatedAt!: Date;
}
