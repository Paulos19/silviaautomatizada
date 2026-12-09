import { PrismaClient } from "@prisma/client"

const prismaClientSingleton = () => {
  return new PrismaClient()
}

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton> | undefined;
} & typeof global;

// Garante que se novos modelos não existirem na instância em cache da memória, reinicializa
const cached = globalThis.prismaGlobal;
const hasLatestModels =
  cached &&
  Boolean((cached as any).waitlistEntry) &&
  Boolean((cached as any).endOfYearCampaign) &&
  Boolean((cached as any).endOfYearContact);

const prisma = (!cached || !hasLatestModels) ? prismaClientSingleton() : cached;

export default prisma

if (process.env.NODE_ENV !== "production") globalThis.prismaGlobal = prisma
