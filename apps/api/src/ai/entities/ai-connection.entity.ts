import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { AiProvider } from '@scoutbook/types';

@Entity()
export class AiConnection {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  userId!: number;

  @Column({ type: 'enum', enum: ['XAI'], default: 'XAI' })
  provider!: AiProvider;

  @Column({ type: 'text' })
  encryptedApiKey!: string;

  @Column({ length: 4 })
  apiKeyLastFour!: string;

  @UpdateDateColumn()
  updatedAt!: Date;
}
