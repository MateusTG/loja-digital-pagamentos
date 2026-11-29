#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/95db9a0b11f8450a76ca9856dd502c2c0167633da4f66ff922645b2614b45cc2/contract';
import startContract from '../../snapshots/95db9a0b11f8450a76ca9856dd502c2c0167633da4f66ff922645b2614b45cc2/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f4695aaae615fdd787bc72644a28848de61c9c6affe6527dd4cbff00d6b0aaa5/contract';
import endContract from '../../snapshots/f4695aaae615fdd787bc72644a28848de61c9c6affe6527dd4cbff00d6b0aaa5/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  // Ajustes manuais sobre o plano gerado:
  // 1. Enum -> enum não tem cast direto no Postgres: as colunas passam por text (::text::"Novo").
  // 2. Os enums antigos só são removidos DEPOIS que nenhuma coluna depende deles.
  // As tabelas Order, Payment e PaymentEvent estavam vazias, então não há perda de dados.
  override get operations() {
    return [
      ...this.renameColumn({
        schema: 'public',
        table: 'User',
        column: 'phone_number',
        to: 'phoneNumber',
      }),
      ...this.renameColumn({ schema: 'public', table: 'Order', column: 'orderId', to: 'userId' }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'OrderStatus',
        members: ['PENDING', 'PAID', 'FAILED', 'CANCELED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PaymentStatus',
        members: ['PENDING', 'APPROVED', 'FAILED', 'EXPIRED', 'CANCELED', 'REFUNDED', 'DECLINED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'Role',
        members: ['CUSTOMER', 'ADMIN'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'Source',
        members: ['WEBHOOK', 'POLLING', 'SIMULATION', 'SYSTEM'],
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('createdAt', 'timestamp(3)', {
          notNull: true,
          default: fn(sql`now()`),
          codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('role', '"Role"', {
          notNull: true,
          default: lit('CUSTOMER'),
          codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'Role' } },
        }),
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'Order',
        column: 'amountCents',
        type: 'int4',
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'Order',
        column: 'status',
        type: '"OrderStatus"',
        using: sql`"status"::text::"OrderStatus"`,
      }),
      this.dropNotNull({ schema: 'public', table: 'Payment', column: 'pixCode' }),
      this.alterColumnType({
        schema: 'public',
        table: 'Payment',
        column: 'status',
        type: '"PaymentStatus"',
        using: sql`"status"::text::"PaymentStatus"`,
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'PaymentEvent',
        column: 'fromStatus',
        type: '"PaymentStatus"',
        using: sql`"fromStatus"::text::"PaymentStatus"`,
      }),
      this.alterColumnType({
        schema: 'public',
        table: 'PaymentEvent',
        column: 'toStatus',
        type: '"PaymentStatus"',
        using: sql`"toStatus"::text::"PaymentStatus"`,
      }),
      this.dropNotNull({ schema: 'public', table: 'User', column: 'phoneNumber' }),
      this.dropNativeEnumType({ schema: 'public', typeName: 'paymentStatus' }),
      this.dropNativeEnumType({ schema: 'public', typeName: 'status' }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'PaymentEvent',
        column: 'source',
        type: '"Source"',
      }),
      this.createIndex({
        schema: 'public',
        table: 'Order',
        index: 'Order_userId_idx',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Payment',
        index: 'Payment_orderId_idx',
        columns: ['orderId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PaymentEvent',
        index: 'PaymentEvent_paymentId_idx',
        columns: ['paymentId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Order',
        foreignKey: {
          name: 'Order_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'product', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Order',
        foreignKey: {
          name: 'Order_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Payment',
        foreignKey: {
          name: 'Payment_orderId_fkey',
          columns: ['orderId'],
          references: { schema: 'public', table: 'Order', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PaymentEvent',
        foreignKey: {
          name: 'PaymentEvent_paymentId_fkey',
          columns: ['paymentId'],
          references: { schema: 'public', table: 'Payment', columns: ['id'] },
          onDelete: 'restrict',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
