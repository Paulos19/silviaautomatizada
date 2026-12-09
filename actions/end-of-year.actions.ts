"use server";

import crypto from "node:crypto";
import prisma from "@/lib/prisma";

const ORCHESTRATOR_API_URL = (
  process.env.ORCHESTRATOR_API_URL ||
  process.env.NEXT_PUBLIC_ORCHESTRATOR_API_URL ||
  ""
).replace(/\/+$/, "");

const DEFAULT_EOY_TEMPLATE = `Olá, {nome}! Tudo bem? 😊

Com a chegada das festas de fim de ano, queremos compartilhar algumas informações importantes para que você possa se organizar com tranquilidade.

🎄 Recesso de fim de ano
Nosso consultório estará em recesso de 30/12 a 10/01, com retorno dos atendimentos em 11/01.

💊 Renovação de receitas
Se você utiliza medicação contínua e precisa renovar sua receita, pedimos que faça a solicitação com antecedência, por este WhatsApp. Lembramos que o prazo para emissão é de até 48 horas úteis. A data limite para solicitação de receitas é dia 23/12/26.

✨ Aproveitamos para desejar a você e à sua família um Feliz Natal e um Ano Novo repleto de saúde, paz e boas realizações!

Agradecemos pela confiança ao longo deste ano e esperamos continuar cuidando de você em 2027.

Com carinho,
Dr. Marco Teixeira e equipe. ❤️`;

export interface EndOfYearCampaignDTO {
  id: string;
  key: string;
  title: string;
  templateMessage: string;
  aiContext: string;
  isActive: boolean;
  batchSize: number;
  intervalHours: number;
  dailyLimit: number;
  startHour: number;
  endHour: number;
  allowWeekends: boolean;
  useAiVariation: boolean;
  lastBatchRunAt: string | null;
  nextBatchRunAt: string | null;
  sentTodayCount: number;
  sentTodayDate: string | null;
  updatedAt: string;
}

export interface EndOfYearContactDTO {
  id: string;
  campaignKey: string;
  patientName: string;
  rawPhone: string | null;
  phone: string | null;
  hasPhone: boolean;
  status: string;
  sentMessage: string | null;
  sentAt: string | null;
  errorMessage: string | null;
  batchId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EndOfYearSummaryDTO {
  total: number;
  pendingWithPhone: number;
  withoutPhone: number;
  sent: number;
  sending: number;
  error: number;
  duplicate: number;
  sentToday: number;
}

function generateId(): string {
  return "eoy_" + crypto.randomBytes(12).toString("hex");
}

function getSaoPauloDateStr(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

function toTitleCase(str: string): string {
  if (!str) return "";
  return str
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (["de", "da", "do", "das", "dos", "e"].includes(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function normalizeEndOfYearPhone(rawInput?: string | null): {
  hasPhone: boolean;
  phone: string | null;
  rawPhone: string | null;
} {
  const trimmed = (rawInput || "").trim();
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (!digitsOnly || digitsOnly.length < 8) {
    return { hasPhone: false, phone: null, rawPhone: null };
  }

  let digits = digitsOnly;
  if (digits.startsWith("0")) {
    digits = digits.replace(/^0+/, "");
  }

  if (!digits.startsWith("55") && (digits.length === 10 || digits.length === 11)) {
    digits = "55" + digits;
  }

  // Celular brasileiro antigo com 8 dígitos (55 + 2 DDD + 8 dígitos começando em 6-9) -> adiciona 9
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

function serializeCampaign(c: any): EndOfYearCampaignDTO {
  const todayStr = getSaoPauloDateStr();
  const sentTodayCount = c.sentTodayDate === todayStr ? Number(c.sentTodayCount || 0) : 0;
  return {
    id: c.id,
    key: c.key,
    title: c.title,
    templateMessage: c.templateMessage,
    aiContext: c.aiContext || "",
    isActive: Boolean(c.isActive),
    batchSize: Number(c.batchSize ?? 40),
    intervalHours: Number(c.intervalHours ?? 5),
    dailyLimit: Number(c.dailyLimit ?? 200),
    startHour: Number(c.startHour ?? 8),
    endHour: Number(c.endHour ?? 20),
    allowWeekends: Boolean(c.allowWeekends),
    useAiVariation: c.useAiVariation !== false,
    lastBatchRunAt: c.lastBatchRunAt ? new Date(c.lastBatchRunAt).toISOString() : null,
    nextBatchRunAt: c.nextBatchRunAt ? new Date(c.nextBatchRunAt).toISOString() : null,
    sentTodayCount,
    sentTodayDate: c.sentTodayDate || null,
    updatedAt: c.updatedAt ? new Date(c.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function serializeContact(c: any): EndOfYearContactDTO {
  return {
    id: c.id,
    campaignKey: c.campaignKey,
    patientName: c.patientName,
    rawPhone: c.rawPhone || null,
    phone: c.phone || null,
    hasPhone: Boolean(c.hasPhone),
    status: c.status,
    sentMessage: c.sentMessage || null,
    sentAt: c.sentAt ? new Date(c.sentAt).toISOString() : null,
    errorMessage: c.errorMessage || null,
    batchId: c.batchId || null,
    createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: c.updatedAt ? new Date(c.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function applyTemplatePlaceholders(template: string, patientName: string): string {
  const firstName = toTitleCase(patientName || "Paciente").split(" ")[0] || "Paciente";
  return template
    .replace(/\{\s*nome\s*\}/gi, firstName)
    .replace(/\{\s*paciente\s*\}/gi, firstName)
    .replace(/\{\s*nome_completo\s*\}/gi, toTitleCase(patientName || "Paciente"));
}

async function generateVariationFallback(
  templateMessage: string,
  patientName: string,
  aiContext: string = ""
): Promise<string> {
  const baseText = applyTemplatePlaceholders(templateMessage, patientName);
  const apiKey = process.env.OPENAI_API_KEY || process.env.LLM_API_KEY || "";
  const baseUrl = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL || process.env.LLM_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    return baseText;
  }

  const firstName = toTitleCase(patientName || "Paciente").split(" ")[0] || "Paciente";
  const openings = [
    `Olá, ${firstName}! Tudo bem? 😊`,
    `Oi, ${firstName}! Tudo bem por aí? 😊`,
    `Olá, ${firstName}! Espero que esteja tudo bem com você! 😊`,
    `Oi, ${firstName}! Como você está? 😊`,
    `Olá, ${firstName}! Tudo certo por aí? 😊`,
  ];
  const intros = [
    "Com a chegada das festas de fim de ano, queremos compartilhar algumas informações importantes para que você possa se organizar com tranquilidade.",
    "Como o fim de ano está chegando, passamos por aqui para deixar algumas orientações importantes para a sua organização.",
    "Nessa reta final do ano, preparamos um resumo rápido de informações importantes para você se programar com calma.",
    "Com a aproximação das datas festivas, gostaríamos de avisar com antecedência sobre o nosso funcionamento neste fim de ano.",
  ];
  const orders = [
    "Coloque primeiro o bloco de Recesso / Funcionamento (com emoji 🎄 ou 📅) e depois o bloco de Renovação de Receitas (com emoji 💊).",
    "Coloque primeiro o bloco de Renovação de Receitas (com emoji 💊) e depois o bloco de Recesso / Funcionamento (com emoji 🎄 ou 📅).",
    "Use títulos bem curtos com emoji na linha de cima de cada bloco temático (ex: '🎄 Recesso de fim de ano' e '💊 Renovação de receitas') seguidos de um parágrafo curto logo abaixo.",
    "Use títulos sutis com emoji na linha de cima de cada bloco (ex: '📅 Funcionamento de fim de ano' e '💊 Pedidos de receitas') com texto leve e acolhedor logo abaixo.",
  ];
  const wishes = [
    "Use ✨ para desejar um Feliz Natal e um Ano Novo repleto de saúde, paz e boas realizações, seguido de um breve agradecimento pela confiança ao longo do ano.",
    "Use 🌟 para desejar boas festas e muita saúde para o paciente e sua família, agradecendo pela confiança e reforçando o cuidado no próximo ano.",
    "Use ✨ para transmitir votos acolhedores de boas festas e um excelente novo ano, agradecendo pela parceria durante todo este ano.",
  ];
  const closings = [
    "Com carinho,\nDr. Marco Teixeira e equipe. ❤️",
    "Um grande abraço,\nDr. Marco Teixeira e equipe. ❤️",
    "Com todo carinho,\nEquipe Dr. Marco Teixeira. ❤️",
    "Atenciosamente,\nDr. Marco Teixeira e equipe. 🤍",
  ];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  const systemPrompt =
    "Você é a Silv.IA, do consultório do Dr. Marco Teixeira (Hospital Otorrinos Curitiba). " +
    "Reescreva o comunicado de Fim de Ano abaixo criando uma mensagem ÚNICA, acolhedora e bem organizada em pequenos blocos para este paciente, " +
    "variando o vocabulário, frases e fluidez para que a Meta/WhatsApp não classifique como disparo automático repetitivo.\n\n" +
    "ESTILO VISUAL OBRIGATÓRIO (SEMPRE EM PEQUENOS BLOCOS SEPARADOS POR LINHA EM BRANCO):\n" +
    "- Bloco 1: Saudação simpática com o primeiro nome.\n" +
    "- Bloco 2: Uma frase acolhedora de introdução sobre a organização de fim de ano.\n" +
    "- Blocos Temáticos (ex: Recesso/Atendimentos e Renovação de Receitas): cada assunto em seu próprio bloquinho, " +
    "com um título curto + emoji sutil na primeira linha (ex: '🎄 Recesso de fim de ano' / '💊 Renovação de receitas') " +
    "e o texto explicativo curto logo abaixo (sem linha em branco entre título e texto do mesmo bloco, e COM linha em branco entre blocos).\n" +
    "- Bloco de Votos + Gratidão: parágrafo curto e carinhoso de boas festas (com ✨ ou 🌟) e agradecimento pela confiança.\n" +
    "- Assinatura final em 2 linhas.\n\n" +
    "DIRETRIZES PARA ESTA VARIAÇÃO:\n" +
    `1) Abertura inspirada em: "${pick(openings)}"\n` +
    `2) Ideia de introdução (reescreva naturalmente): "${pick(intros)}"\n` +
    `3) Organização dos blocos: ${pick(orders)}\n` +
    `4) Votos e agradecimento: ${pick(wishes)}\n` +
    `5) Assinatura final: "${pick(closings)}"\n\n` +
    "REGRAS INEGOCIÁVEIS:\n" +
    "- Preserve 100% de TODAS as informações factuais do template base e do contexto (datas exatas, horários, prazos de receitas, data limite, regras, links).\n" +
    "- NUNCA invente nenhuma data, prazo ou número que não esteja informado no template base ou no contexto.\n" +
    "- PROIBIDO usar markdown (**negrito**, ###, ou listas com traço/asterisco). Use apenas texto limpo, quebras de linha e emojis sutis.\n" +
    "- Retorne APENAS o texto final pronto para envio no WhatsApp, sem aspas nem comentários.";

  const userPrompt =
    `Nome do paciente: ${firstName}\n` +
    (aiContext.trim() ? `Contexto adicional do consultório: ${aiContext.trim()}\n` : "") +
    `\nTemplate base escrito pela Ana:\n${baseText}`;

  try {
    const isReasoningModel =
      model.toLowerCase().includes("sol") ||
      model.toLowerCase().includes("luna") ||
      model.startsWith("o1") ||
      model.startsWith("o3");

    const body: Record<string, any> = {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    };

    if (isReasoningModel) {
      body.reasoning_effort = "none";
      body.max_completion_tokens = 900;
    } else {
      body.temperature = 0.85;
      body.max_tokens = 900;
    }

    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (resp.ok) {
      const json = await resp.json();
      const text = (json?.choices?.[0]?.message?.content || "").trim();
      if (text && text.length >= 20) {
        return text;
      }
    }
  } catch (err) {
    console.warn("[generateVariationFallback] Falha na variação via LLM, usando base:", err);
  }

  return baseText;
}

// ─────────────────────────────────────────────────────────────────────────────
// CAMADA DE ACESSO SQL RESILIENTE (FUNCIONA MESMO COM PRISMA CLIENT EM CACHE NO NEXT DEV)
// ─────────────────────────────────────────────────────────────────────────────

async function dbGetCampaignRow(): Promise<any | null> {
  const rows = await prisma.$queryRawUnsafe<any[]>(
    'SELECT * FROM "EndOfYearCampaign" WHERE "key" = $1 LIMIT 1',
    "default"
  );
  return rows[0] || null;
}

async function dbGetContactById(id: string): Promise<any | null> {
  const rows = await prisma.$queryRawUnsafe<any[]>(
    'SELECT * FROM "EndOfYearContact" WHERE "id" = $1 LIMIT 1',
    id
  );
  return rows[0] || null;
}

// ─────────────────────────────────────────────────────────────────────────────
// CAMPANHA (LEITURA E CONFIGURAÇÃO)
// ─────────────────────────────────────────────────────────────────────────────

export async function getOrCreateEndOfYearCampaignAction(): Promise<{
  success: boolean;
  data?: EndOfYearCampaignDTO;
  error?: string;
}> {
  try {
    let campaign = await dbGetCampaignRow();

    if (!campaign) {
      const newId = generateId();
      const rows = await prisma.$queryRawUnsafe<any[]>(
        `INSERT INTO "EndOfYearCampaign" (
          "id", "key", "title", "templateMessage", "aiContext",
          "isActive", "batchSize", "intervalHours", "dailyLimit",
          "startHour", "endHour", "allowWeekends", "useAiVariation",
          "sentTodayCount", "createdAt", "updatedAt"
        ) VALUES ($1, 'default', $2, $3, '', false, 40, 5, 200, 8, 20, false, true, 0, NOW(), NOW())
        ON CONFLICT ("key") DO UPDATE SET "updatedAt" = NOW()
        RETURNING *`,
        newId,
        "Comunicado de Fim de Ano",
        DEFAULT_EOY_TEMPLATE
      );
      campaign = rows[0];
    }

    return { success: true, data: serializeCampaign(campaign) };
  } catch (error: any) {
    console.error("[getOrCreateEndOfYearCampaignAction] Erro:", error);
    return { success: false, error: "Falha ao carregar configuração da campanha de Fim de Ano." };
  }
}

export async function updateEndOfYearCampaignAction(data: {
  title?: string;
  templateMessage?: string;
  aiContext?: string;
  isActive?: boolean;
  batchSize?: number;
  intervalHours?: number;
  dailyLimit?: number;
  startHour?: number;
  endHour?: number;
  allowWeekends?: boolean;
  useAiVariation?: boolean;
}): Promise<{
  success: boolean;
  data?: EndOfYearCampaignDTO;
  error?: string;
}> {
  try {
    const existingRes = await getOrCreateEndOfYearCampaignAction();
    if (!existingRes.success || !existingRes.data) {
      return { success: false, error: existingRes.error };
    }
    const existing = existingRes.data;

    const title = data.title !== undefined ? data.title.trim() || "Comunicado de Fim de Ano" : existing.title;
    const templateMessage =
      data.templateMessage !== undefined ? data.templateMessage.trim() : existing.templateMessage;
    const aiContext = data.aiContext !== undefined ? data.aiContext.trim() : existing.aiContext;
    const isActive = data.isActive !== undefined ? data.isActive : existing.isActive;
    const batchSize = Math.max(1, Math.min(200, Number(data.batchSize ?? existing.batchSize) || 40));
    const intervalHours = Math.max(1, Math.min(24, Number(data.intervalHours ?? existing.intervalHours) || 5));
    const dailyLimit = Math.max(batchSize, Math.min(1000, Number(data.dailyLimit ?? existing.dailyLimit) || 200));
    const startHour = Math.max(0, Math.min(23, Number(data.startHour ?? existing.startHour)));
    const endHour = Math.max(startHour + 1, Math.min(24, Number(data.endHour ?? existing.endHour)));
    const allowWeekends = data.allowWeekends !== undefined ? data.allowWeekends : existing.allowWeekends;
    const useAiVariation = data.useAiVariation !== undefined ? data.useAiVariation : existing.useAiVariation;

    if (data.isActive === true && !templateMessage) {
      return {
        success: false,
        error: "Preencha o template da mensagem antes de ativar os disparos programados.",
      };
    }

    let nextBatchRunAt: Date | null = existing.nextBatchRunAt ? new Date(existing.nextBatchRunAt) : null;
    if (data.isActive === true) {
      const now = new Date();
      if (existing.lastBatchRunAt) {
        const nextFromLast = new Date(new Date(existing.lastBatchRunAt).getTime() + intervalHours * 3600 * 1000);
        nextBatchRunAt = nextFromLast > now ? nextFromLast : now;
      } else {
        nextBatchRunAt = now;
      }
    } else if (data.isActive === false) {
      nextBatchRunAt = null;
    }

    const rows = await prisma.$queryRawUnsafe<any[]>(
      `UPDATE "EndOfYearCampaign"
       SET "title" = $1,
           "templateMessage" = $2,
           "aiContext" = $3,
           "isActive" = $4,
           "batchSize" = $5,
           "intervalHours" = $6,
           "dailyLimit" = $7,
           "startHour" = $8,
           "endHour" = $9,
           "allowWeekends" = $10,
           "useAiVariation" = $11,
           "nextBatchRunAt" = $12,
           "updatedAt" = NOW()
       WHERE "key" = 'default'
       RETURNING *`,
      title,
      templateMessage,
      aiContext,
      isActive,
      batchSize,
      intervalHours,
      dailyLimit,
      startHour,
      endHour,
      allowWeekends,
      useAiVariation,
      nextBatchRunAt
    );

    return { success: true, data: serializeCampaign(rows[0]) };
  } catch (error: any) {
    console.error("[updateEndOfYearCampaignAction] Erro:", error);
    return { success: false, error: "Falha ao salvar configuração da campanha." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// LISTAGEM PAGINADA DE CONTATOS + RESUMO
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchEndOfYearDashboardDataAction(params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  filter?: "ALL" | "PENDENTE" | "SEM_NUMERO" | "ENVIADO" | "ENVIANDO" | "ERRO" | "DUPLICADO";
}): Promise<{
  success: boolean;
  data?: {
    campaign: EndOfYearCampaignDTO;
    summary: EndOfYearSummaryDTO;
    contacts: EndOfYearContactDTO[];
    pagination: {
      page: number;
      pageSize: number;
      totalFiltered: number;
      totalPages: number;
    };
  };
  error?: string;
}> {
  try {
    const campaignRes = await getOrCreateEndOfYearCampaignAction();
    if (!campaignRes.success || !campaignRes.data) {
      return { success: false, error: campaignRes.error };
    }
    const campaign = campaignRes.data;

    const page = Math.max(1, Number(params?.page || 1));
    const pageSize = Math.max(5, Math.min(100, Number(params?.pageSize || 25)));
    const search = (params?.search || "").trim();
    const filter = params?.filter || "ALL";

    // Todos os contadores globais em 1 única query super rápida!
    const summaryRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE "status" = 'PENDENTE' AND "hasPhone" = true)::int AS "pendingWithPhone",
        COUNT(*) FILTER (WHERE "hasPhone" = false)::int AS "withoutPhone",
        COUNT(*) FILTER (WHERE "status" = 'ENVIADO')::int AS "sent",
        COUNT(*) FILTER (WHERE "status" = 'ENVIANDO')::int AS "sending",
        COUNT(*) FILTER (WHERE "status" = 'ERRO')::int AS "error",
        COUNT(*) FILTER (WHERE "status" = 'DUPLICADO')::int AS "duplicate"
       FROM "EndOfYearContact"
       WHERE "campaignKey" = 'default'`
    );
    const s = summaryRows[0] || {};

    const conditions: string[] = [`"campaignKey" = 'default'`];
    const queryParams: any[] = [];

    if (filter === "PENDENTE") {
      conditions.push(`"status" = 'PENDENTE' AND "hasPhone" = true`);
    } else if (filter === "SEM_NUMERO") {
      conditions.push(`"hasPhone" = false`);
    } else if (filter === "ENVIADO") {
      conditions.push(`"status" = 'ENVIADO'`);
    } else if (filter === "ENVIANDO") {
      conditions.push(`"status" = 'ENVIANDO'`);
    } else if (filter === "ERRO") {
      conditions.push(`"status" = 'ERRO'`);
    } else if (filter === "DUPLICADO") {
      conditions.push(`"status" = 'DUPLICADO'`);
    }

    if (search) {
      const cleanDigits = search.replace(/\D/g, "");
      queryParams.push(`%${search}%`);
      const textIdx = queryParams.length;
      if (cleanDigits) {
        queryParams.push(`%${cleanDigits}%`);
        const digitIdx = queryParams.length;
        conditions.push(
          `("patientName" ILIKE $${textIdx} OR COALESCE("rawPhone", '') ILIKE $${textIdx} OR COALESCE("phone", '') ILIKE $${digitIdx})`
        );
      } else {
        conditions.push(
          `("patientName" ILIKE $${textIdx} OR COALESCE("rawPhone", '') ILIKE $${textIdx})`
        );
      }
    }

    const whereSql = conditions.join(" AND ");

    const countRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(*)::int AS "cnt" FROM "EndOfYearContact" WHERE ${whereSql}`,
      ...queryParams
    );
    const totalFiltered = Number(countRows[0]?.cnt || 0);
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    const limitIdx = queryParams.length + 1;
    const offsetIdx = queryParams.length + 2;

    const contacts = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM "EndOfYearContact"
       WHERE ${whereSql}
       ORDER BY "sentAt" DESC NULLS LAST, "patientName" ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      ...queryParams,
      pageSize,
      offset
    );

    return {
      success: true,
      data: {
        campaign,
        summary: {
          total: Number(s.total || 0),
          pendingWithPhone: Number(s.pendingWithPhone || 0),
          withoutPhone: Number(s.withoutPhone || 0),
          sent: Number(s.sent || 0),
          sending: Number(s.sending || 0),
          error: Number(s.error || 0),
          duplicate: Number(s.duplicate || 0),
          sentToday: campaign.sentTodayCount,
        },
        contacts: contacts.map(serializeContact),
        pagination: {
          page: safePage,
          pageSize,
          totalFiltered,
          totalPages,
        },
      },
    };
  } catch (error: any) {
    console.error("[fetchEndOfYearDashboardDataAction] Erro:", error);
    return { success: false, error: "Falha ao carregar contatos de Fim de Ano." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CRUD DE CONTATOS (EDITAR TELEFONE / ADICIONAR / RESETAR ERRO)
// ─────────────────────────────────────────────────────────────────────────────

export async function updateEndOfYearContactAction(
  id: string,
  data: { patientName?: string; rawPhone?: string; status?: string }
): Promise<{ success: boolean; data?: EndOfYearContactDTO; error?: string }> {
  try {
    const existing = await dbGetContactById(id);
    if (!existing) {
      return { success: false, error: "Contato não encontrado." };
    }

    let patientName = existing.patientName;
    let rawPhone = existing.rawPhone;
    let phone = existing.phone;
    let hasPhone = Boolean(existing.hasPhone);
    let status = existing.status;
    let errorMessage = existing.errorMessage;

    if (data.patientName !== undefined && data.patientName.trim()) {
      patientName = data.patientName.trim();
    }

    if (data.rawPhone !== undefined) {
      const normalized = normalizeEndOfYearPhone(data.rawPhone);
      rawPhone = normalized.rawPhone;
      phone = normalized.phone;
      hasPhone = normalized.hasPhone;
      if (normalized.hasPhone && status === "ERRO") {
        status = "PENDENTE";
        errorMessage = null;
      }
    }

    if (data.status !== undefined && ["PENDENTE", "ENVIADO", "ERRO", "DUPLICADO"].includes(data.status)) {
      status = data.status;
      if (data.status === "PENDENTE") {
        errorMessage = null;
      }
    }

    const rows = await prisma.$queryRawUnsafe<any[]>(
      `UPDATE "EndOfYearContact"
       SET "patientName" = $1,
           "rawPhone" = $2,
           "phone" = $3,
           "hasPhone" = $4,
           "status" = $5,
           "errorMessage" = $6,
           "updatedAt" = NOW()
       WHERE "id" = $7
       RETURNING *`,
      patientName,
      rawPhone,
      phone,
      hasPhone,
      status,
      errorMessage,
      id
    );

    return { success: true, data: serializeContact(rows[0]) };
  } catch (error: any) {
    console.error("[updateEndOfYearContactAction] Erro:", error);
    return { success: false, error: "Falha ao atualizar contato." };
  }
}

export async function createEndOfYearContactAction(data: {
  patientName: string;
  rawPhone?: string;
}): Promise<{ success: boolean; data?: EndOfYearContactDTO; error?: string }> {
  try {
    const name = (data.patientName || "").trim();
    if (!name) {
      return { success: false, error: "Informe o nome do paciente." };
    }
    const normalized = normalizeEndOfYearPhone(data.rawPhone);
    const newId = generateId();

    const rows = await prisma.$queryRawUnsafe<any[]>(
      `INSERT INTO "EndOfYearContact" (
        "id", "campaignKey", "patientName", "rawPhone", "phone", "hasPhone", "status", "createdAt", "updatedAt"
      ) VALUES ($1, 'default', $2, $3, $4, $5, 'PENDENTE', NOW(), NOW())
      RETURNING *`,
      newId,
      name,
      normalized.rawPhone,
      normalized.phone,
      normalized.hasPhone
    );

    return { success: true, data: serializeContact(rows[0]) };
  } catch (error: any) {
    console.error("[createEndOfYearContactAction] Erro:", error);
    return { success: false, error: "Falha ao adicionar contato." };
  }
}

export async function deleteEndOfYearContactAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await prisma.$executeRawUnsafe('DELETE FROM "EndOfYearContact" WHERE "id" = $1', id);
    return { success: true };
  } catch (error: any) {
    console.error("[deleteEndOfYearContactAction] Erro:", error);
    return { success: false, error: "Falha ao remover contato." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PREVIEW DE VARIAÇÃO IA (ANTI-SPAM META)
// ─────────────────────────────────────────────────────────────────────────────

export async function generateEndOfYearVariationPreviewAction(
  templateMessage: string,
  sampleName: string = "Maria Clara",
  aiContext: string = ""
): Promise<{ success: boolean; variation?: string; error?: string }> {
  try {
    if (!templateMessage.trim()) {
      return { success: false, error: "Digite um template de mensagem primeiro." };
    }

    if (ORCHESTRATOR_API_URL) {
      try {
        const resp = await fetch(`${ORCHESTRATOR_API_URL}/orchestrator/eoy/preview-variation`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            template_message: templateMessage,
            patient_name: sampleName,
            ai_context: aiContext,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.success && data.variation) {
            return { success: true, variation: data.variation };
          }
        }
      } catch (pyErr) {
        console.warn("[generateEndOfYearVariationPreviewAction] Fallback local:", pyErr);
      }
    }

    const variation = await generateVariationFallback(templateMessage, sampleName, aiContext);
    return { success: true, variation };
  } catch (error: any) {
    console.error("[generateEndOfYearVariationPreviewAction] Erro:", error);
    return { success: false, error: "Falha ao gerar variação da mensagem." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DISPARO INDIVIDUAL MANUAL & LOTE MANUAL (SOMENTE STATUS = PENDENTE)
// ─────────────────────────────────────────────────────────────────────────────

async function incrementSentTodayCounter() {
  const todayStr = getSaoPauloDateStr();
  await prisma.$executeRawUnsafe(
    `UPDATE "EndOfYearCampaign"
     SET "sentTodayCount" = CASE WHEN "sentTodayDate" = $1 THEN "sentTodayCount" + 1 ELSE 1 END,
         "sentTodayDate" = $1,
         "updatedAt" = NOW()
     WHERE "key" = 'default'`,
    todayStr
  );
}

export async function dispatchSingleEndOfYearContactAction(
  contactId: string,
  options?: { allowRetryError?: boolean }
): Promise<{ success: boolean; sentMessage?: string; error?: string }> {
  try {
    const campaignRes = await getOrCreateEndOfYearCampaignAction();
    if (!campaignRes.success || !campaignRes.data) {
      return { success: false, error: "Campanha de Fim de Ano não encontrada." };
    }
    const campaign = campaignRes.data;
    if (!campaign.templateMessage.trim()) {
      return { success: false, error: "Configure e salve o template da mensagem antes de disparar." };
    }

    const contact = await dbGetContactById(contactId);
    if (!contact) {
      return { success: false, error: "Contato não encontrado." };
    }
    if (!contact.hasPhone || !contact.phone) {
      return { success: false, error: "Este contato não possui número de WhatsApp cadastrado." };
    }
    if (contact.status === "ENVIADO") {
      return { success: false, error: "Este contato já recebeu o comunicado (status ENVIADO)." };
    }
    if (contact.status === "ENVIANDO") {
      return { success: false, error: "Este contato já está em processo de envio." };
    }

    const allowedStatuses = options?.allowRetryError ? ["PENDENTE", "ERRO"] : ["PENDENTE"];
    if (!allowedStatuses.includes(contact.status)) {
      return {
        success: false,
        error: `Disparo bloqueado: apenas contatos com status PENDENTE podem ser enviados (status atual: ${contact.status}).`,
      };
    }

    // Lock atômico para impedir envio duplicado
    const lockedCount = options?.allowRetryError
      ? await prisma.$executeRawUnsafe(
          `UPDATE "EndOfYearContact"
           SET "status" = 'ENVIANDO', "errorMessage" = NULL, "batchId" = 'manual-single', "updatedAt" = NOW()
           WHERE "id" = $1 AND "status" IN ('PENDENTE', 'ERRO')`,
          contactId
        )
      : await prisma.$executeRawUnsafe(
          `UPDATE "EndOfYearContact"
           SET "status" = 'ENVIANDO', "errorMessage" = NULL, "batchId" = 'manual-single', "updatedAt" = NOW()
           WHERE "id" = $1 AND "status" = 'PENDENTE'`,
          contactId
        );

    if (lockedCount === 0) {
      return { success: false, error: "Contato já foi capturado por outro disparo." };
    }

    let finalMessage = "";
    let sentOk = false;
    let errorMsg = "";

    // 1. Tenta via Python Orchestrator (gera variação IA + registra na memória da Silvia + envia WhatsApp)
    if (ORCHESTRATOR_API_URL) {
      try {
        const pyResp = await fetch(`${ORCHESTRATOR_API_URL}/orchestrator/eoy/dispatch-single`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contact_id: contact.id,
            patient_name: contact.patientName,
            phone: contact.phone,
            template_message: campaign.templateMessage,
            ai_context: campaign.aiContext,
            use_ai_variation: campaign.useAiVariation,
          }),
        });
        if (pyResp.ok) {
          const pyData = await pyResp.json();
          if (pyData.success) {
            sentOk = true;
            finalMessage = pyData.sent_message || "";
          } else {
            errorMsg = pyData.error || "Erro no envio via Orquestrador.";
          }
        }
      } catch (pyErr: any) {
        console.warn("[dispatchSingleEndOfYearContactAction] Orquestrador indisponível, usando fallback:", pyErr.message);
      }
    }

    // 2. Fallback direto Next.js (gera variação via OpenAI + envia via Evolution API)
    if (!sentOk && !errorMsg) {
      try {
        finalMessage = campaign.useAiVariation
          ? await generateVariationFallback(campaign.templateMessage, contact.patientName, campaign.aiContext)
          : applyTemplatePlaceholders(campaign.templateMessage, contact.patientName);

        const evoUrl = (process.env.EVOLUTION_API_URL || "").replace(/\/+$/, "");
        const evoKey = process.env.EVOLUTION_API_KEY || "";
        const evoInst = process.env.EVOLUTION_INSTANCE || "";

        if (!evoUrl || !evoKey || !evoInst) {
          errorMsg = "Credenciais Evolution API não configuradas no servidor.";
        } else {
          const evoResp = await fetch(`${evoUrl}/message/sendText/${evoInst}`, {
            method: "POST",
            headers: {
              apikey: evoKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              number: contact.phone,
              text: finalMessage,
            }),
          });
          if (evoResp.ok) {
            sentOk = true;
          } else {
            const errTxt = await evoResp.text();
            errorMsg = `Evolution API retornou erro ${evoResp.status}: ${errTxt.slice(0, 140)}`;
          }
        }
      } catch (fbErr: any) {
        errorMsg = fbErr.message || "Falha ao enviar via Evolution API.";
      }
    }

    if (sentOk) {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'ENVIADO', "sentMessage" = $1, "sentAt" = NOW(), "errorMessage" = NULL, "batchId" = 'manual-single', "updatedAt" = NOW()
         WHERE "id" = $2`,
        finalMessage,
        contact.id
      );
      await incrementSentTodayCounter();
      return { success: true, sentMessage: finalMessage };
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'ERRO', "errorMessage" = $1, "updatedAt" = NOW()
         WHERE "id" = $2`,
        errorMsg || "Falha desconhecida no envio.",
        contact.id
      );
      return { success: false, error: errorMsg || "Falha ao enviar mensagem." };
    }
  } catch (error: any) {
    console.error("[dispatchSingleEndOfYearContactAction] Erro:", error);
    return { success: false, error: error.message || "Erro interno ao disparar mensagem." };
  }
}

export async function dispatchManualBatchEndOfYearAction(params: {
  contactIds?: string[];
  limit?: number;
}): Promise<{
  success: boolean;
  mode?: "background_orchestrator" | "direct_fallback";
  queuedCount?: number;
  dispatched?: number;
  errors?: number;
  skippedDuplicates?: number;
  message?: string;
  error?: string;
}> {
  try {
    const campaignRes = await getOrCreateEndOfYearCampaignAction();
    if (!campaignRes.success || !campaignRes.data) {
      return { success: false, error: "Campanha não encontrada." };
    }
    const campaign = campaignRes.data;
    if (!campaign.templateMessage.trim()) {
      return { success: false, error: "Salve o template da mensagem antes de disparar um lote." };
    }

    const batchId = `manual-${new Date().toISOString().replace(/[:.]/g, "").slice(0, 15)}`;
    const limit = Math.max(1, Math.min(100, Number(params.limit || campaign.batchSize || 40)));

    const claimedRes = await claimEndOfYearBatchAction(limit, batchId, params.contactIds);
    if (!claimedRes.success) {
      return { success: false, error: claimedRes.error };
    }

    const contactsToSend = claimedRes.contacts || [];
    const skippedDuplicates = claimedRes.skippedDuplicates || 0;

    if (contactsToSend.length === 0) {
      return {
        success: false,
        error:
          skippedDuplicates > 0
            ? `Os contatos verificados tinham números duplicados já enviados (${skippedDuplicates} marcados como DUPLICADO).`
            : "Não há contatos com status PENDENTE e telefone válido disponíveis para este lote.",
      };
    }

    // 1. Disparo assíncrono protegido via Python Orchestrator (delay randômico entre envios + memória da Silvia)
    if (ORCHESTRATOR_API_URL) {
      try {
        const pyResp = await fetch(`${ORCHESTRATOR_API_URL}/orchestrator/eoy/dispatch-batch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            batch_id: batchId,
            template_message: campaign.templateMessage,
            ai_context: campaign.aiContext,
            use_ai_variation: campaign.useAiVariation,
            contacts: contactsToSend.map((c) => ({
              id: c.id,
              patient_name: c.patientName,
              phone: c.phone,
            })),
          }),
        });
        if (pyResp.ok) {
          const pyData = await pyResp.json();
          if (pyData.success) {
            return {
              success: true,
              mode: "background_orchestrator",
              queuedCount: contactsToSend.length,
              skippedDuplicates,
              message: `Lote iniciado em segundo plano para ${contactsToSend.length} paciente(s) com intervalos anti-bloqueio! Acompanhe a atualização de status em tempo real.`,
            };
          }
        }
      } catch (pyErr: any) {
        console.warn("[dispatchManualBatchEndOfYearAction] Python indisponível, fallback direto:", pyErr.message);
      }
    }

    // 2. Fallback direto caso Python Orchestrator esteja offline (limita a 15 por chamada)
    const fallbackContacts = contactsToSend.slice(0, 15);
    const remainingIds = contactsToSend.slice(15).map((c) => c.id);
    if (remainingIds.length > 0) {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact" SET "status" = 'PENDENTE', "batchId" = NULL, "updatedAt" = NOW() WHERE "id" = ANY($1::text[])`,
        remainingIds
      );
    }

    let dispatched = 0;
    let errors = 0;
    const evoUrl = (process.env.EVOLUTION_API_URL || "").replace(/\/+$/, "");
    const evoKey = process.env.EVOLUTION_API_KEY || "";
    const evoInst = process.env.EVOLUTION_INSTANCE || "";

    for (const c of fallbackContacts) {
      try {
        const msg = campaign.useAiVariation
          ? await generateVariationFallback(campaign.templateMessage, c.patientName, campaign.aiContext)
          : applyTemplatePlaceholders(campaign.templateMessage, c.patientName);

        const evoResp = await fetch(`${evoUrl}/message/sendText/${evoInst}`, {
          method: "POST",
          headers: { apikey: evoKey, "Content-Type": "application/json" },
          body: JSON.stringify({ number: c.phone, text: msg }),
        });

        if (evoResp.ok) {
          await prisma.$executeRawUnsafe(
            `UPDATE "EndOfYearContact"
             SET "status" = 'ENVIADO', "sentMessage" = $1, "sentAt" = NOW(), "errorMessage" = NULL, "updatedAt" = NOW()
             WHERE "id" = $2`,
            msg,
            c.id
          );
          await incrementSentTodayCounter();
          dispatched++;
        } else {
          const errTxt = await evoResp.text();
          await prisma.$executeRawUnsafe(
            `UPDATE "EndOfYearContact"
             SET "status" = 'ERRO', "errorMessage" = $1, "updatedAt" = NOW()
             WHERE "id" = $2`,
            `Erro ${evoResp.status}: ${errTxt.slice(0, 120)}`,
            c.id
          );
          errors++;
        }
        await new Promise((r) => setTimeout(r, 2500));
      } catch (e: any) {
        await prisma.$executeRawUnsafe(
          `UPDATE "EndOfYearContact"
           SET "status" = 'ERRO', "errorMessage" = $1, "updatedAt" = NOW()
           WHERE "id" = $2`,
          e.message || "Falha no envio",
          c.id
        );
        errors++;
      }
    }

    return {
      success: true,
      mode: "direct_fallback",
      dispatched,
      errors,
      skippedDuplicates,
      message: `Lote finalizado (modo direto): ${dispatched} enviados, ${errors} erros.`,
    };
  } catch (error: any) {
    console.error("[dispatchManualBatchEndOfYearAction] Erro:", error);
    return { success: false, error: error.message || "Falha ao executar lote manual." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AÇÕES DE INTEGRAÇÃO PARA O AGENTE PYTHON / ORQUESTRADOR (WEBHOOK N8N)
// ─────────────────────────────────────────────────────────────────────────────

export async function claimEndOfYearBatchAction(
  limit: number = 40,
  batchId?: string,
  specificIds?: string[]
): Promise<{
  success: boolean;
  campaign?: EndOfYearCampaignDTO;
  contacts?: EndOfYearContactDTO[];
  skippedDuplicates?: number;
  error?: string;
}> {
  try {
    const campaignRes = await getOrCreateEndOfYearCampaignAction();
    if (!campaignRes.success || !campaignRes.data) {
      return { success: false, error: campaignRes.error };
    }
    const campaign = campaignRes.data;

    // Libera contatos travados em ENVIANDO há mais de 30 minutos
    await prisma.$executeRawUnsafe(
      `UPDATE "EndOfYearContact"
       SET "status" = 'PENDENTE', "updatedAt" = NOW()
       WHERE "campaignKey" = 'default'
         AND "status" = 'ENVIANDO'
         AND "updatedAt" < NOW() - INTERVAL '30 minutes'`
    );

    // Telefones que já receberam envio (impede duplicidade no mesmo WhatsApp)
    const alreadySentRows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT DISTINCT "phone" FROM "EndOfYearContact"
       WHERE "campaignKey" = 'default'
         AND "status" IN ('ENVIADO', 'ENVIANDO')
         AND "phone" IS NOT NULL`
    );
    const sentPhonesSet = new Set<string>(alreadySentRows.map((r: any) => String(r.phone)));

    const candidates =
      specificIds && specificIds.length > 0
        ? await prisma.$queryRawUnsafe<any[]>(
            `SELECT * FROM "EndOfYearContact"
             WHERE "campaignKey" = 'default'
               AND "status" = 'PENDENTE'
               AND "hasPhone" = true
               AND "phone" IS NOT NULL
               AND "id" = ANY($1::text[])
             ORDER BY "patientName" ASC`,
            specificIds
          )
        : await prisma.$queryRawUnsafe<any[]>(
            `SELECT * FROM "EndOfYearContact"
             WHERE "campaignKey" = 'default'
               AND "status" = 'PENDENTE'
               AND "hasPhone" = true
               AND "phone" IS NOT NULL
             ORDER BY "patientName" ASC
             LIMIT $1`,
            limit * 2
          );

    const selected: any[] = [];
    const duplicateIds: string[] = [];

    for (const c of candidates) {
      if (selected.length >= limit) break;
      const p = String(c.phone || "");
      if (!p) continue;
      if (sentPhonesSet.has(p)) {
        duplicateIds.push(c.id);
        continue;
      }
      sentPhonesSet.add(p);
      selected.push(c);
    }

    if (duplicateIds.length > 0) {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'DUPLICADO',
             "errorMessage" = 'Mesmo número de WhatsApp já contemplado em outro cadastro da campanha.',
             "updatedAt" = NOW()
         WHERE "id" = ANY($1::text[]) AND "status" = 'PENDENTE'`,
        duplicateIds
      );
    }

    const effectiveBatchId = batchId || `auto-${new Date().toISOString().replace(/[:.]/g, "").slice(0, 15)}`;
    const claimed: any[] = [];

    for (const c of selected) {
      const updatedCount = await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'ENVIANDO', "batchId" = $1, "errorMessage" = NULL, "updatedAt" = NOW()
         WHERE "id" = $2 AND "status" = 'PENDENTE'`,
        effectiveBatchId,
        c.id
      );
      if (updatedCount > 0) {
        claimed.push({ ...c, status: "ENVIANDO", batchId: effectiveBatchId });
      }
    }

    if (claimed.length > 0 && effectiveBatchId.startsWith("auto-")) {
      const now = new Date();
      const nextRun = new Date(now.getTime() + campaign.intervalHours * 3600 * 1000);
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearCampaign"
         SET "lastBatchRunAt" = $1, "nextBatchRunAt" = $2, "updatedAt" = NOW()
         WHERE "key" = 'default'`,
        now,
        nextRun
      );
    }

    return {
      success: true,
      campaign,
      contacts: claimed.map(serializeContact),
      skippedDuplicates: duplicateIds.length,
    };
  } catch (error: any) {
    console.error("[claimEndOfYearBatchAction] Erro:", error);
    return { success: false, error: "Falha ao reservar lote de contatos pendentes." };
  }
}

export async function updateEndOfYearContactResultAction(payload: {
  id: string;
  status: "ENVIADO" | "ERRO" | "PENDENTE";
  sentMessage?: string;
  errorMessage?: string;
  batchId?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    if (!payload.id) return { success: false, error: "ID do contato ausente." };

    if (payload.status === "ENVIADO") {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'ENVIADO',
             "sentMessage" = $1,
             "sentAt" = NOW(),
             "errorMessage" = NULL,
             "batchId" = COALESCE($2, "batchId"),
             "updatedAt" = NOW()
         WHERE "id" = $3`,
        payload.sentMessage || null,
        payload.batchId || null,
        payload.id
      );
      await incrementSentTodayCounter();
    } else if (payload.status === "ERRO") {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'ERRO',
             "errorMessage" = $1,
             "batchId" = COALESCE($2, "batchId"),
             "updatedAt" = NOW()
         WHERE "id" = $3`,
        payload.errorMessage || "Erro ao enviar via WhatsApp",
        payload.batchId || null,
        payload.id
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE "EndOfYearContact"
         SET "status" = 'PENDENTE', "errorMessage" = NULL, "updatedAt" = NOW()
         WHERE "id" = $1`,
        payload.id
      );
    }

    return { success: true };
  } catch (error: any) {
    console.error("[updateEndOfYearContactResultAction] Erro:", error);
    return { success: false, error: "Falha ao atualizar resultado do contato." };
  }
}

/**
 * Fornece o contexto completo do Comunicado de Fim de Ano para a Silv.IA
 * (campanha ativa + mensagem exata que foi disparada para aquele paciente específico).
 */
export async function getEndOfYearContextForSilviaAction(phone?: string): Promise<{
  success: boolean;
  data?: {
    campaign: EndOfYearCampaignDTO;
    patientDispatch: {
      patientName: string;
      sentMessage: string | null;
      sentAt: string | null;
    } | null;
  };
  error?: string;
}> {
  try {
    const campaignRes = await getOrCreateEndOfYearCampaignAction();
    if (!campaignRes.success || !campaignRes.data) {
      return { success: false, error: campaignRes.error };
    }

    let patientDispatch: {
      patientName: string;
      sentMessage: string | null;
      sentAt: string | null;
    } | null = null;

    if (phone) {
      const cleanDigits = phone.replace(/\D/g, "");
      const suffix8 = cleanDigits.length >= 8 ? cleanDigits.slice(-8) : cleanDigits;

      if (suffix8.length >= 8) {
        const rows = await prisma.$queryRawUnsafe<any[]>(
          `SELECT "patientName", "sentMessage", "sentAt"
           FROM "EndOfYearContact"
           WHERE "campaignKey" = 'default'
             AND "status" = 'ENVIADO'
             AND "phone" LIKE $1
           ORDER BY "sentAt" DESC NULLS LAST
           LIMIT 1`,
          `%${suffix8}`
        );

        const match = rows[0];
        if (match) {
          patientDispatch = {
            patientName: match.patientName,
            sentMessage: match.sentMessage || null,
            sentAt: match.sentAt ? new Date(match.sentAt).toISOString() : null,
          };
        }
      }
    }

    return {
      success: true,
      data: {
        campaign: campaignRes.data,
        patientDispatch,
      },
    };
  } catch (error: any) {
    console.error("[getEndOfYearContextForSilviaAction] Erro:", error);
    return { success: false, error: "Falha ao obter contexto de Fim de Ano." };
  }
}
