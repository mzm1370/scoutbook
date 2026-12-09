import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type {
  FeatureProcessTrack,
  FeatureStage,
  RiskTier,
} from '@scoutbook/types';

@Entity()
export class Feature {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Owning multi-repo Project (RFC 0043). Nullable only during bootstrap migrate. */
  @Column({ type: 'int', nullable: true })
  projectId!: number | null;

  @Column({ length: 200 })
  title!: string;

  @Column({ type: 'text' })
  problem!: string;

  @Column({ type: 'enum', enum: ['P1', 'P2', 'P3'] })
  riskTier!: RiskTier;

  @Column({
    type: 'enum',
    enum: ['LIGHT', 'RFC'],
    default: 'RFC',
  })
  processTrack!: FeatureProcessTrack;

  @Column({
    type: 'enum',
    enum: [
      'IDEA',
      'SCOUTING',
      'RFC',
      'RACI',
      'IMPLEMENTATION',
      'TESTING',
      'REVIEW',
      'RELEASE',
    ],
    default: 'IDEA',
  })
  currentStage!: FeatureStage;

  @Column()
  createdByUserId!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
