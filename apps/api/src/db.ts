import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  workerPrisma?: PrismaClient;
  workerDbRef?: unknown;
};

function getClient(): PrismaClient {
  if (globalForPrisma.workerPrisma) {
    return globalForPrisma.workerPrisma;
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.prisma;
}

export function setWorkerDb(d1Binding: unknown): void {
  if (!d1Binding) return;
  if (globalForPrisma.workerDbRef === d1Binding && globalForPrisma.workerPrisma) {
    return;
  }
  const adapter = new PrismaD1(d1Binding as ConstructorParameters<typeof PrismaD1>[0]);
  globalForPrisma.workerDbRef = d1Binding;
  globalForPrisma.workerPrisma = new PrismaClient({
    adapter,
    log: ["error"],
  });
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
