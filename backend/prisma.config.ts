import 'dotenv/config';
import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig as ormConfig, prisma7Schema } from '@prisma/orm-postgres/config';
import { resolveDatabaseUrl } from './src/config/database-url';

export default definePrismaConfig({
  orm: ormConfig({
    contract: prisma7Schema("prisma/schema.prisma"),
    output: "src/prisma",
    db: {
      // DATABASE_URL ou as partes POSTGRES_* (ver src/config/database-url.ts).
      connection: resolveDatabaseUrl() ?? '',
    },
  }),
});
