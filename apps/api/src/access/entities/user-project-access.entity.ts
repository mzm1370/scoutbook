import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Per-user project visibility (RFC 0048). No rows = all projects allowed. */
@Entity('user_project_access')
export class UserProjectAccess {
  @PrimaryColumn({ type: 'int' })
  userId!: number;

  @PrimaryColumn({ type: 'int' })
  projectId!: number;

  @Column({ type: 'boolean', default: true })
  allowed!: boolean;
}
