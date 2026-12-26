import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AccessTimestamps } from './base';
import { Plan } from './plan.entity';
import { NumberColumnType } from '../utils/database-type-helper';

@Entity()
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ length: 255, nullable: true })
  description: string;

  @Column({ name: 'default_import_format', type: 'varchar', length: 32, nullable: true })
  defaultImportFormat: string | null;

  @Column({ name: 'supported_locales', type: 'simple-json', nullable: true })
  supportedLocales: string[] | null;

  @Column({ name: 'fallback_locale', type: 'varchar', length: 32, nullable: true })
  fallbackLocale: string | null;

  @Column({ name: 'default_export_format', type: 'varchar', length: 32, nullable: true })
  defaultExportFormat: string | null;

  @Column(NumberColumnType.integer(0))
  termsCount: number;

  @Column(NumberColumnType.integer(0))
  localesCount: number;

  @ManyToOne(() => Plan, { onDelete: 'SET NULL', nullable: true })
  plan: Plan;

  @Column(type => AccessTimestamps)
  date: AccessTimestamps;
}
