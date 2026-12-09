import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_EOY_TEMPLATE = `Olá, {nome}! Tudo bem?

Aqui é a Silv.IA, do consultório do Dr. Marco Antonio (Hospital Otorrinos Curitiba).

Com a chegada das festas de fim de ano, estamos passando para avisar com antecedência sobre o nosso funcionamento e os pedidos de receitas médicas nesta reta final do ano.

Se você precisar renovar alguma receita de uso contínuo ou organizar seu atendimento antes do recesso, recomendamos solicitar com antecedência por aqui mesmo no WhatsApp, lembrando que o prazo de avaliação é de até 48 horas úteis.

Qualquer dúvida sobre receitas ou horários de atendimento neste fim de ano, pode responder por aqui que te ajudo!`;

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function normalizePhone(rawInput) {
  const trimmed = String(rawInput || "").trim();
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (!digitsOnly || digitsOnly.length < 8) {
    return { hasPhone: false, phone: null, rawPhone: null };
  }

  let digits = digitsOnly.replace(/^0+/, "");
  if (!digits.startsWith("55") && (digits.length === 10 || digits.length === 11)) {
    digits = "55" + digits;
  }

  // Celular brasileiro antigo com 8 dígitos (55 + 2 DDD + 8 dígitos começando em 6-9) -> insere 9
  if (digits.length === 12 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const subscriber = digits.slice(4);
    if (/^[6-9]/.test(subscriber)) {
      digits = `55${ddd}9${subscriber}`;
    }
  }

  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  let display = trimmed;
  if (local.length === 11) {
    display = `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  } else if (local.length === 10) {
    display = `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }

  return {
    hasPhone: digits.length >= 10,
    phone: digits.length >= 10 ? digits : null,
    rawPhone: display || null,
  };
}

function parseHtmlSpreadsheet(filePath) {
  const html = fs.readFileSync(filePath, "utf-8");
  const rows = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  const contacts = [];

  for (const row of rows) {
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (tds.length < 2) continue;

    const name = decodeHtmlEntities(tds[0].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    const rawPhoneStr = decodeHtmlEntities(tds[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

    if (!name) continue;
    if (name.toLowerCase() === "nome" && rawPhoneStr.toLowerCase() === "telefone") continue;

    const norm = normalizePhone(rawPhoneStr);
    contacts.push({
      campaignKey: "default",
      patientName: name,
      rawPhone: norm.rawPhone,
      phone: norm.phone,
      hasPhone: norm.hasPhone,
      status: "PENDENTE",
    });
  }

  return contacts;
}

async function main() {
  const htmlPath = process.argv[2];
  if (!htmlPath) {
    console.error("Uso: node scripts/import-end-of-year-contacts.mjs <caminho_para_Pacientes.html>");
    process.exit(1);
  }

  const resolvedPath = path.resolve(htmlPath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`Arquivo não encontrado: ${resolvedPath}`);
    process.exit(1);
  }

  console.log(`Lendo planilha HTML: ${resolvedPath}`);
  const parsed = parseHtmlSpreadsheet(resolvedPath);
  const withPhone = parsed.filter((c) => c.hasPhone).length;
  const withoutPhone = parsed.length - withPhone;
  console.log(`Encontrados ${parsed.length} contatos (${withPhone} com telefone, ${withoutPhone} sem telefone).`);

  // Garante campanha padrão criada (pausada por segurança até a Ana ativar!)
  await prisma.endOfYearCampaign.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      title: "Comunicado de Fim de Ano",
      templateMessage: DEFAULT_EOY_TEMPLATE,
      aiContext: "",
      isActive: false,
      batchSize: 40,
      intervalHours: 5,
      dailyLimit: 200,
      startHour: 8,
      endHour: 20,
      allowWeekends: false,
      useAiVariation: true,
    },
  });

  // Carrega contatos já existentes para garantir idempotência (nunca duplica ao reexecutar)
  const existing = await prisma.endOfYearContact.findMany({
    where: { campaignKey: "default" },
    select: { patientName: true, phone: true },
  });
  const existingKeys = new Set(
    existing.map((e) => `${e.patientName.trim().toLowerCase()}|${e.phone || ""}`)
  );

  const toInsert = [];
  for (const c of parsed) {
    const key = `${c.patientName.trim().toLowerCase()}|${c.phone || ""}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    toInsert.push(c);
  }

  console.log(`Contatos já existentes no banco: ${existing.length}. Novos a importar: ${toInsert.length}.`);

  const CHUNK_SIZE = 250;
  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const chunk = toInsert.slice(i, i + CHUNK_SIZE);
    const res = await prisma.endOfYearContact.createMany({ data: chunk });
    inserted += res.count;
    console.log(`  Progresso: ${inserted}/${toInsert.length} inseridos...`);
  }

  const [totalDb, pendingWithPhoneDb, withoutPhoneDb] = await Promise.all([
    prisma.endOfYearContact.count({ where: { campaignKey: "default" } }),
    prisma.endOfYearContact.count({ where: { campaignKey: "default", status: "PENDENTE", hasPhone: true } }),
    prisma.endOfYearContact.count({ where: { campaignKey: "default", hasPhone: false } }),
  ]);

  console.log("\n=== IMPORTAÇÃO CONCLUÍDA COM SUCESSO ===");
  console.log(`Total no banco (EndOfYearContact): ${totalDb}`);
  console.log(`Pendentes com telefone válido: ${pendingWithPhoneDb}`);
  console.log(`Sem número (explicitados no frontend): ${withoutPhoneDb}`);
}

main()
  .catch((err) => {
    console.error("Erro na importação:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
