import app from './app';
import { env } from './config/env';
import { db } from './prisma/db';

const server = app.listen(env.PORT, () => {
    console.log(`API rodando em http://localhost:${env.PORT} (gateway: ${env.GATEWAY_MODE})`);
    console.log(`Documentação: http://localhost:${env.PORT}/docs`);
});

/** Encerramento gracioso: termina as requisições em andamento e fecha o banco (docker stop envia SIGTERM). */
function shutdown(signal: string) {
    console.log(`${signal} recebido, encerrando...`);
    server.close(async () => {
        await db.close();
        process.exit(0);
    });
    // Se algo travar, força a saída.
    setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
