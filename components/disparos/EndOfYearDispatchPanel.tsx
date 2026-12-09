"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Send,
  Sparkles,
  Clock,
  CheckCircle2,
  CheckCheck,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Phone,
  PhoneOff,
  Pencil,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Users,
  Play,
  Pause,
  Save,
  ShieldCheck,
  Wand2,
  CalendarClock,
  RotateCcw,
  Trash2,
  Copy,
  Info,
  Loader2,
} from "lucide-react";
import {
  fetchEndOfYearDashboardDataAction,
  updateEndOfYearCampaignAction,
  updateEndOfYearContactAction,
  createEndOfYearContactAction,
  deleteEndOfYearContactAction,
  generateEndOfYearVariationPreviewAction,
  dispatchSingleEndOfYearContactAction,
  dispatchManualBatchEndOfYearAction,
  EndOfYearCampaignDTO,
  EndOfYearContactDTO,
  EndOfYearSummaryDTO,
} from "@/actions/end-of-year.actions";
import { toast } from "@/components/ui/sonner";

type ContactFilter =
  | "ALL"
  | "PENDENTE"
  | "SEM_NUMERO"
  | "ENVIADO"
  | "ENVIANDO"
  | "ERRO"
  | "DUPLICADO";

function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatDateTimeBR(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export default function EndOfYearDispatchPanel() {
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [campaign, setCampaign] = useState<EndOfYearCampaignDTO | null>(null);
  const [summary, setSummary] = useState<EndOfYearSummaryDTO>({
    total: 0,
    pendingWithPhone: 0,
    withoutPhone: 0,
    sent: 0,
    sending: 0,
    error: 0,
    duplicate: 0,
    sentToday: 0,
  });
  const [contacts, setContacts] = useState<EndOfYearContactDTO[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 25,
    totalFiltered: 0,
    totalPages: 1,
  });

  // Filtros e busca server-side
  const [filter, setFilter] = useState<ContactFilter>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  // Campos editáveis da campanha
  const [templateMessage, setTemplateMessage] = useState("");
  const [aiContext, setAiContext] = useState("");
  const [batchSize, setBatchSize] = useState(40);
  const [intervalHours, setIntervalHours] = useState(5);
  const [dailyLimit, setDailyLimit] = useState(200);
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(20);
  const [allowWeekends, setAllowWeekends] = useState(false);
  const [useAiVariation, setUseAiVariation] = useState(true);
  const [campaignDirty, setCampaignDirty] = useState(false);

  // Estados de ação
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);
  const [dispatchingContactId, setDispatchingContactId] = useState<string | null>(null);
  const [dispatchingBatch, setDispatchingBatch] = useState(false);
  const [manualBatchSize, setManualBatchSize] = useState(40);

  // Seleção múltipla para lote manual
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modais
  const [editingContact, setEditingContact] = useState<EndOfYearContactDTO | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingContact, setSavingContact] = useState(false);

  const [isNewContactOpen, setIsNewContactOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [creatingContact, setCreatingContact] = useState(false);

  const [viewingSentContact, setViewingSentContact] = useState<EndOfYearContactDTO | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSampleName, setPreviewSampleName] = useState("Maria Clara");
  const [previewText, setPreviewText] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Debounce da busca
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadData = useCallback(
    async (silent: boolean = false) => {
      if (!silent) setIsRefreshing(true);
      const res = await fetchEndOfYearDashboardDataAction({
        page,
        pageSize: 25,
        search: debouncedSearch,
        filter,
      });
      setIsLoading(false);
      setIsRefreshing(false);

      if (res.success && res.data) {
        setSummary(res.data.summary);
        setContacts(res.data.contacts);
        setPagination(res.data.pagination);

        setCampaign(res.data.campaign);
        if (!campaignDirty) {
          setTemplateMessage(res.data.campaign.templateMessage);
          setAiContext(res.data.campaign.aiContext || "");
          setBatchSize(res.data.campaign.batchSize);
          setIntervalHours(res.data.campaign.intervalHours);
          setDailyLimit(res.data.campaign.dailyLimit);
          setStartHour(res.data.campaign.startHour);
          setEndHour(res.data.campaign.endHour);
          setAllowWeekends(res.data.campaign.allowWeekends);
          setUseAiVariation(res.data.campaign.useAiVariation);
        }
      } else if (!silent) {
        toast.error(res.error || "Erro ao carregar dados de Fim de Ano.");
      }
    },
    [page, debouncedSearch, filter, campaignDirty]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  // Auto-refresh suave enquanto houver envios em andamento (ENVIANDO > 0)
  useEffect(() => {
    if (summary.sending > 0) {
      const iv = setInterval(() => {
        loadData(true);
      }, 6000);
      return () => clearInterval(iv);
    }
  }, [summary.sending, loadData]);

  // Salvar template + contexto Silvia
  const handleSaveTemplate = async () => {
    if (!templateMessage.trim()) {
      toast.error("Escreva o template da mensagem antes de salvar.");
      return;
    }
    setSavingTemplate(true);
    const res = await updateEndOfYearCampaignAction({
      templateMessage,
      aiContext,
      useAiVariation,
    });
    setSavingTemplate(false);

    if (res.success && res.data) {
      setCampaign(res.data);
      setCampaignDirty(false);
      toast.success("Template e contexto da Silv.IA salvos com sucesso!");
    } else {
      toast.error(res.error || "Erro ao salvar template.");
    }
  };

  // Salvar regras de programação de lotes
  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    const res = await updateEndOfYearCampaignAction({
      templateMessage,
      aiContext,
      batchSize,
      intervalHours,
      dailyLimit,
      startHour,
      endHour,
      allowWeekends,
      useAiVariation,
    });
    setSavingSchedule(false);

    if (res.success && res.data) {
      setCampaign(res.data);
      setCampaignDirty(false);
      toast.success(
        `Programação salva: ${res.data.batchSize} contatos a cada ${res.data.intervalHours}h (limite ${res.data.dailyLimit}/dia).`
      );
    } else {
      toast.error(res.error || "Erro ao salvar programação.");
    }
  };

  // Ativar / Pausar disparos automáticos
  const handleToggleActive = async () => {
    if (!campaign) return;
    const nextState = !campaign.isActive;
    if (nextState && !templateMessage.trim()) {
      toast.error("Configure o template da mensagem antes de ativar os disparos.");
      return;
    }
    setTogglingActive(true);
    const res = await updateEndOfYearCampaignAction({
      templateMessage,
      aiContext,
      batchSize,
      intervalHours,
      dailyLimit,
      startHour,
      endHour,
      allowWeekends,
      useAiVariation,
      isActive: nextState,
    });
    setTogglingActive(false);

    if (res.success && res.data) {
      setCampaign(res.data);
      setCampaignDirty(false);
      toast.success(
        nextState
          ? `Automação de Fim de Ano ATIVADA! Lotes de ${res.data.batchSize} a cada ${res.data.intervalHours}h.`
          : "Automação de Fim de Ano PAUSADA."
      );
    } else {
      toast.error(res.error || "Falha ao alterar status da automação.");
    }
  };

  // Gerar preview com variação IA
  const handlePreviewVariation = async (nameOverride?: string) => {
    if (!templateMessage.trim()) {
      toast.error("Escreva o template primeiro.");
      return;
    }
    setPreviewOpen(true);
    setLoadingPreview(true);
    const res = await generateEndOfYearVariationPreviewAction(
      templateMessage,
      nameOverride || previewSampleName,
      aiContext
    );
    setLoadingPreview(false);
    if (res.success && res.variation) {
      setPreviewText(res.variation);
    } else {
      toast.error(res.error || "Erro ao gerar variação.");
    }
  };

  // Abrir edição de contato (especialmente para adicionar número em contatos sem telefone!)
  const openEditModal = (contact: EndOfYearContactDTO) => {
    setEditingContact(contact);
    setEditName(contact.patientName);
    setEditPhone(contact.rawPhone || "");
  };

  const handleSaveEditContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact) return;
    setSavingContact(true);
    const res = await updateEndOfYearContactAction(editingContact.id, {
      patientName: editName.trim(),
      rawPhone: editPhone.trim(),
    });
    setSavingContact(false);

    if (res.success && res.data) {
      toast.success(
        res.data.hasPhone
          ? `Contato "${res.data.patientName}" atualizado com WhatsApp ${res.data.rawPhone}!`
          : `Contato "${res.data.patientName}" salvo (sem número).`
      );
      setEditingContact(null);
      loadData(true);
    } else {
      toast.error(res.error || "Erro ao atualizar contato.");
    }
  };

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error("Informe o nome do paciente.");
      return;
    }
    setCreatingContact(true);
    const res = await createEndOfYearContactAction({
      patientName: newName.trim(),
      rawPhone: newPhone.trim(),
    });
    setCreatingContact(false);

    if (res.success) {
      toast.success("Paciente adicionado à lista de Fim de Ano!");
      setIsNewContactOpen(false);
      setNewName("");
      setNewPhone("");
      loadData(true);
    } else {
      toast.error(res.error || "Falha ao adicionar contato.");
    }
  };

  const handleResetToPending = async (contact: EndOfYearContactDTO) => {
    const res = await updateEndOfYearContactAction(contact.id, { status: "PENDENTE" });
    if (res.success) {
      toast.success(`${contact.patientName} voltou para status PENDENTE.`);
      loadData(true);
    } else {
      toast.error(res.error || "Erro ao resetar status.");
    }
  };

  const handleDeleteContact = async (contact: EndOfYearContactDTO) => {
    if (!confirm(`Remover "${contact.patientName}" da campanha de Fim de Ano?`)) return;
    const res = await deleteEndOfYearContactAction(contact.id);
    if (res.success) {
      toast.success("Contato removido.");
      loadData(true);
    } else {
      toast.error(res.error || "Erro ao remover contato.");
    }
  };

  // Disparo individual manual
  const handleDispatchSingle = async (contact: EndOfYearContactDTO, allowRetryError = false) => {
    if (!contact.hasPhone || !contact.phone) {
      toast.error("Adicione um número de WhatsApp antes de disparar.");
      openEditModal(contact);
      return;
    }
    if (campaignDirty) {
      await handleSaveTemplate();
    }
    setDispatchingContactId(contact.id);
    const res = await dispatchSingleEndOfYearContactAction(contact.id, { allowRetryError });
    setDispatchingContactId(null);

    if (res.success) {
      toast.success(`Comunicado enviado com sucesso para ${contact.patientName}!`);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(contact.id);
        return next;
      });
      loadData(true);
    } else {
      toast.error(res.error || "Falha ao enviar comunicado.");
      loadData(true);
    }
  };

  // Disparo em lote manual (para selecionados OU próximos N pendentes)
  const handleDispatchManualBatch = async (useSelected: boolean) => {
    if (campaignDirty) {
      await handleSaveTemplate();
    }

    const ids = useSelected ? Array.from(selectedIds) : undefined;
    const countLabel = useSelected
      ? `${ids?.length || 0} contato(s) selecionado(s)`
      : `até ${manualBatchSize} contato(s) PENDENTES`;

    if (
      !confirm(
        `Deseja iniciar o disparo em lote para ${countLabel}?\n\n` +
          `• Apenas contatos com status PENDENTE e telefone válido serão enviados.\n` +
          `• Cada mensagem será personalizada com variação anti-spam e intervalo humano.\n` +
          `• A Silv.IA receberá o contexto completo de cada envio.`
      )
    ) {
      return;
    }

    setDispatchingBatch(true);
    const res = await dispatchManualBatchEndOfYearAction({
      contactIds: ids,
      limit: useSelected ? ids?.length : manualBatchSize,
    });
    setDispatchingBatch(false);

    if (res.success) {
      toast.success(res.message || "Lote iniciado com sucesso!");
      setSelectedIds(new Set());
      loadData(true);
    } else {
      toast.error(res.error || "Não foi possível iniciar o lote.");
    }
  };

  // Seleção de checkboxes (apenas pendentes com telefone)
  const eligibleOnPage = contacts.filter((c) => c.status === "PENDENTE" && c.hasPhone);
  const allEligibleSelected =
    eligibleOnPage.length > 0 && eligibleOnPage.every((c) => selectedIds.has(c.id));

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allEligibleSelected) {
        eligibleOnPage.forEach((c) => next.delete(c.id));
      } else {
        eligibleOnPage.forEach((c) => next.add(c.id));
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Cálculos de estimativa da programação
  const batchesPerDay = Math.max(1, Math.floor(dailyLimit / Math.max(1, batchSize)));
  const estimatedDays =
    summary.pendingWithPhone > 0 ? Math.ceil(summary.pendingWithPhone / Math.max(1, dailyLimit)) : 0;
  const totalWithPhone = Math.max(1, summary.total - summary.withoutPhone);
  const progressPct = Math.min(100, Math.round((summary.sent / totalWithPhone) * 100));

  return (
    <div className="space-y-6">
      {/* Bento Grid de Métricas de Fim de Ano */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* Card 1: Total & Progresso */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E8E2D6] shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
              Base Total
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F3EFE6] text-[#064E3B] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-[#1E1E1E]">
              {summary.total.toLocaleString("pt-BR")}
            </span>
            <span className="text-xs text-[#9CA3AF]">pacientes</span>
          </div>
          <div className="mt-2.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[#6B7280]">
              <span>Progresso (com nº)</span>
              <span className="font-bold text-[#064E3B]">{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#F3EFE6] overflow-hidden">
              <div
                className="h-full bg-[#064E3B] rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 2: Pendentes com Telefone */}
        <button
          onClick={() => {
            setFilter("PENDENTE");
            setPage(1);
          }}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-[0_2px_12px_rgba(245,158,11,0.05)] bg-gradient-to-br from-white to-amber-50/30 hover:border-amber-400 ${
            filter === "PENDENTE" ? "border-amber-500 ring-2 ring-amber-200" : "border-amber-200/80"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-800 uppercase tracking-wider">
              Pendentes
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-amber-900">
              {summary.pendingWithPhone.toLocaleString("pt-BR")}
            </span>
            <span className="text-xs text-amber-700">na fila</span>
          </div>
          <p className="mt-2 text-[10px] text-amber-800/80">
            Somente estes recebem disparo automático
          </p>
        </button>

        {/* Card 3: Enviados */}
        <button
          onClick={() => {
            setFilter("ENVIADO");
            setPage(1);
          }}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-[0_2px_12px_rgba(16,185,129,0.05)] bg-gradient-to-br from-white to-emerald-50/30 hover:border-emerald-400 ${
            filter === "ENVIADO" ? "border-emerald-500 ring-2 ring-emerald-200" : "border-emerald-200/80"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">
              Disparados
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-emerald-900">
              {summary.sent.toLocaleString("pt-BR")}
            </span>
            <span className="text-xs text-emerald-700">enviados</span>
          </div>
          <p className="mt-2 text-[10px] text-emerald-800/80">
            Hoje: <b>{summary.sentToday}</b> / {dailyLimit} limite diário
          </p>
        </button>

        {/* Card 4: Sem Número (Explícito para a Ana!) */}
        <button
          onClick={() => {
            setFilter("SEM_NUMERO");
            setPage(1);
          }}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-[0_2px_12px_rgba(225,29,72,0.06)] bg-gradient-to-br from-white to-rose-50/40 hover:border-rose-400 ${
            filter === "SEM_NUMERO" ? "border-rose-500 ring-2 ring-rose-200" : "border-rose-200/80"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-rose-800 uppercase tracking-wider">
              Sem Número
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <PhoneOff className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-rose-900">
              {summary.withoutPhone.toLocaleString("pt-BR")}
            </span>
            <span className="text-xs text-rose-700">faltando nº</span>
          </div>
          <p className="mt-2 text-[10px] text-rose-800/90 font-medium">
            Clique para filtrar e preencher telefones
          </p>
        </button>

        {/* Card 5: Status da Automação */}
        <div
          className={`bg-white rounded-2xl p-4 sm:p-5 border col-span-2 lg:col-span-1 shadow-sm ${
            campaign?.isActive
              ? "border-emerald-300 bg-gradient-to-br from-white to-emerald-50/40"
              : "border-[#E8E2D6]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
              Automação
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                campaign?.isActive
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  campaign?.isActive ? "bg-emerald-500 animate-pulse" : "bg-gray-400"
                }`}
              />
              {campaign?.isActive ? "ATIVA" : "PAUSADA"}
            </span>
          </div>
          <div className="mt-2.5 text-sm font-bold text-[#1E1E1E]">
            {batchSize} contatos / {intervalHours}h
          </div>
          <p className="mt-1.5 text-[10px] text-[#6B7280]">
            {summary.sending > 0 ? (
              <span className="text-blue-700 font-semibold flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                Enviando lote agora ({summary.sending})...
              </span>
            ) : campaign?.isActive && campaign?.nextBatchRunAt ? (
              <>Próximo lote: <b>{formatDateTimeBR(campaign.nextBatchRunAt)}</b></>
            ) : (
              <>Último lote: <b>{formatDateTimeBR(campaign?.lastBatchRunAt)}</b></>
            )}
          </p>
        </div>
      </div>

      {/* Painel de Configuração: Template + Contexto Silvia | Programação Anti-Spam */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Esquerda (7 cols): Editor de Template & Contexto da Silvia */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E8E2D6] shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E8E2D6]/70">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#064E3B] text-white flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#1E1E1E]">
                  Template de Aviso de Fim de Ano
                </h2>
                <p className="text-[11px] text-[#6B7280]">
                  Base para os avisos de receitas e horários festivos • Cada envio ganha variação única pela IA.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTemplateMessage((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}{nome}`);
                setCampaignDirty(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#F3EFE6] hover:bg-[#E8E2D6] text-[#064E3B] text-[11px] font-semibold transition-colors self-start sm:self-auto"
            >
              + Inserir {"{nome}"}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#374151] flex items-center justify-between">
              <span>Mensagem Base da Campanha</span>
              <span className="text-[10px] font-normal text-[#9CA3AF]">
                {templateMessage.length} caracteres
              </span>
            </label>
            <textarea
              rows={7}
              value={templateMessage}
              onChange={(e) => {
                setTemplateMessage(e.target.value);
                setCampaignDirty(true);
              }}
              placeholder="Escreva aqui o comunicado de fim de ano com datas de recesso e orientações para renovação de receitas..."
              className="w-full p-3.5 text-xs leading-relaxed rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20 focus:border-[#064E3B] transition-all resize-y"
            />
          </div>

          {/* Contexto Extra para a Silv.IA */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#374151] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#064E3B]" />
              <span>Contexto Adicional para a Silv.IA (Respostas aos Pacientes)</span>
            </label>
            <textarea
              rows={3}
              value={aiContext}
              onChange={(e) => {
                setAiContext(e.target.value);
                setCampaignDirty(true);
              }}
              placeholder="Ex: Recesso do consultório de 23/12 a 04/01. Pedidos de receita serão aceitos até dia 18/12 às 16h. Retorno normal em 05/01..."
              className="w-full p-3 text-xs leading-relaxed rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20 focus:border-[#064E3B] transition-all resize-y"
            />
            <p className="text-[11px] text-[#6B7280] flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#064E3B] shrink-0 mt-0.5" />
              <span>
                A <b>Silv.IA</b> recebe automaticamente a mensagem exata disparada para cada paciente + estas instruções, para responder com perfeição caso o paciente responda pedindo receita ou tirando dúvidas.
              </span>
            </p>
          </div>

          {/* Toggle de Variação IA + Botões */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E8E2D6]/70">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useAiVariation}
                onChange={(e) => {
                  setUseAiVariation(e.target.checked);
                  setCampaignDirty(true);
                }}
                className="w-4 h-4 rounded border-[#D1D5DB] text-[#064E3B] focus:ring-[#064E3B]"
              />
              <div>
                <span className="text-xs font-bold text-[#1E1E1E] block">
                  Reescrita Única por IA (Anti-Spam Meta)
                </span>
                <span className="text-[10px] text-[#6B7280]">
                  Cada paciente recebe uma variação humana diferente preservando 100% das datas e regras.
                </span>
              </div>
            </label>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handlePreviewVariation()}
                disabled={loadingPreview || !templateMessage.trim()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-all active:scale-95 disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5 text-amber-700" />
                <span>Testar Variação IA</span>
              </button>

              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={savingTemplate}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#064E3B]/90 transition-all shadow-sm active:scale-95 disabled:opacity-50"
              >
                {savingTemplate ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Salvar Template</span>
              </button>
            </div>
          </div>
        </div>

        {/* Direita (5 cols): Programação de Lotes Automáticos & Disparo Manual */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-[#E8E2D6] shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D6]/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#1E1E1E]">
                    Programação por Lotes
                  </h2>
                  <p className="text-[11px] text-[#6B7280]">
                    Proteção anti-bloqueio WhatsApp/Meta
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleActive}
                disabled={togglingActive}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50 ${
                  campaign?.isActive
                    ? "bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                {togglingActive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : campaign?.isActive ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{campaign?.isActive ? "Pausar Automação" : "Ativar Automação"}</span>
              </button>
            </div>

            {/* Grid de Parâmetros */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#374151]">
                  Contatos / Lote
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={batchSize}
                  onChange={(e) => {
                    setBatchSize(Number(e.target.value) || 1);
                    setCampaignDirty(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#374151]">
                  Intervalo (horas)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={intervalHours}
                  onChange={(e) => {
                    setIntervalHours(Number(e.target.value) || 1);
                    setCampaignDirty(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#374151]">
                  Limite / Dia
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={dailyLimit}
                  onChange={(e) => {
                    setDailyLimit(Number(e.target.value) || 1);
                    setCampaignDirty(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#374151]">
                  Início da janela (h)
                </label>
                <select
                  value={startHour}
                  onChange={(e) => {
                    setStartHour(Number(e.target.value));
                    setCampaignDirty(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white"
                >
                  {Array.from({ length: 18 }, (_, i) => i + 6).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#374151]">
                  Fim da janela (h)
                </label>
                <select
                  value={endHour}
                  onChange={(e) => {
                    setEndHour(Number(e.target.value));
                    setCampaignDirty(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white"
                >
                  {Array.from({ length: 17 }, (_, i) => i + 8).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#374151] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={!allowWeekends}
                onChange={(e) => {
                  setAllowWeekends(!e.target.checked);
                  setCampaignDirty(true);
                }}
                className="w-4 h-4 rounded border-[#D1D5DB] text-[#064E3B] focus:ring-[#064E3B]"
              />
              <span>Pular sábados e domingos (enviar apenas em dias úteis)</span>
            </label>

            {/* Box de Resumo Inteligente */}
            <div className="p-3.5 rounded-xl bg-[#FBF9F4] border border-[#E8E2D6] text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-[#064E3B]">
                <ShieldCheck className="w-4 h-4" />
                <span>Estimativa Anti-Bloqueio</span>
              </div>
              <p className="text-[11px] text-[#4B5563] leading-relaxed">
                Serão disparados <b>{batchSize} contatos</b> por lote a cada <b>{intervalHours}h</b> (até{" "}
                <b>{batchesPerDay} lotes</b> / <b>{dailyLimit} envios por dia</b>), entre{" "}
                <b>{String(startHour).padStart(2, "0")}h</b> e{" "}
                <b>{String(endHour).padStart(2, "0")}h</b>, com intervalo randômico de 8–20s entre cada WhatsApp.
              </p>
              {summary.pendingWithPhone > 0 && (
                <p className="text-[11px] text-[#064E3B] font-semibold">
                  Previsão para concluir os {summary.pendingWithPhone.toLocaleString("pt-BR")} pendentes: ~
                  {estimatedDays} dia(s).
                </p>
              )}
            </div>
          </div>

          {/* Botões de Programação + Lote Manual Rápido */}
          <div className="space-y-2.5 pt-2 border-t border-[#E8E2D6]/70">
            <button
              type="button"
              onClick={handleSaveSchedule}
              disabled={savingSchedule}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E8E2D6] hover:bg-[#F3EFE6] text-[#1E1E1E] text-xs font-bold transition-all active:scale-95 disabled:opacity-50"
            >
              {savingSchedule ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[#064E3B]" />
              )}
              <span>Salvar Programação de Lotes</span>
            </button>

            <div className="flex items-center gap-2">
              <select
                value={manualBatchSize}
                onChange={(e) => setManualBatchSize(Number(e.target.value))}
                className="px-2.5 py-2.5 text-xs font-bold rounded-xl border border-[#E8E2D6] bg-[#FBF9F4] text-[#1E1E1E]"
                title="Tamanho do lote manual"
              >
                <option value={5}>5 contatos</option>
                <option value={10}>10 contatos</option>
                <option value={20}>20 contatos</option>
                <option value={40}>40 contatos</option>
                <option value={50}>50 contatos</option>
              </select>

              <button
                type="button"
                onClick={() => handleDispatchManualBatch(false)}
                disabled={dispatchingBatch || summary.pendingWithPhone === 0}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-xs font-bold hover:bg-[#064E3B]/90 transition-all shadow-md shadow-[#064E3B]/15 active:scale-95 disabled:opacity-50"
              >
                {dispatchingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Disparar Lote Manual Agora</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Alerta Explícito de Contatos Sem Número (se houver) */}
      {summary.withoutPhone > 0 && filter !== "SEM_NUMERO" && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/80 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <PhoneOff className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-rose-900">
                {summary.withoutPhone} contato(s) da planilha estão sem número de telefone
              </p>
              <p className="text-[11px] text-rose-800/90">
                Eles não receberão disparos até que o telefone seja adicionado. Você pode editar qualquer contato facilmente para incluir o WhatsApp.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilter("SEM_NUMERO");
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition-all shrink-0 shadow-sm active:scale-95"
          >
            Ver Contatos Sem Número ({summary.withoutPhone})
          </button>
        </div>
      )}

      {/* Barra de Filtros, Busca e Ações na Lista de Contatos */}
      <div className="bg-white rounded-2xl p-4 border border-[#E8E2D6] shadow-sm space-y-3">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
          {/* Busca */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar paciente por nome ou número de telefone..."
              className="w-full pl-10 pr-8 py-2 text-xs rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20 focus:border-[#064E3B]"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Pílulas de Filtro */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0">
            <button
              onClick={() => {
                setFilter("ALL");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                filter === "ALL"
                  ? "bg-[#064E3B] text-white shadow-sm"
                  : "bg-[#F3EFE6] text-[#374151] hover:bg-[#E8E2D6]"
              }`}
            >
              Todos ({summary.total})
            </button>

            <button
              onClick={() => {
                setFilter("PENDENTE");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                filter === "PENDENTE"
                  ? "bg-amber-700 text-white shadow-sm"
                  : "bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
              }`}
            >
              Pendentes ({summary.pendingWithPhone})
            </button>

            <button
              onClick={() => {
                setFilter("SEM_NUMERO");
                setPage(1);
              }}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                filter === "SEM_NUMERO"
                  ? "bg-rose-700 text-white shadow-sm"
                  : "bg-rose-50 text-rose-900 border border-rose-200 hover:bg-rose-100"
              }`}
            >
              <PhoneOff className="w-3 h-3" />
              <span>Sem Número ({summary.withoutPhone})</span>
            </button>

            <button
              onClick={() => {
                setFilter("ENVIADO");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                filter === "ENVIADO"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100"
              }`}
            >
              Enviados ({summary.sent})
            </button>

            {summary.sending > 0 && (
              <button
                onClick={() => {
                  setFilter("ENVIANDO");
                  setPage(1);
                }}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                  filter === "ENVIANDO"
                    ? "bg-blue-700 text-white shadow-sm"
                    : "bg-blue-50 text-blue-900 border border-blue-200"
                }`}
              >
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Enviando ({summary.sending})</span>
              </button>
            )}

            {summary.error > 0 && (
              <button
                onClick={() => {
                  setFilter("ERRO");
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                  filter === "ERRO"
                    ? "bg-red-700 text-white shadow-sm"
                    : "bg-red-50 text-red-900 border border-red-200 hover:bg-red-100"
                }`}
              >
                Erros ({summary.error})
              </button>
            )}

            {summary.duplicate > 0 && (
              <button
                onClick={() => {
                  setFilter("DUPLICADO");
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                  filter === "DUPLICADO"
                    ? "bg-purple-700 text-white shadow-sm"
                    : "bg-purple-50 text-purple-900 border border-purple-200 hover:bg-purple-100"
                }`}
              >
                Duplicados ({summary.duplicate})
              </button>
            )}
          </div>

          {/* Botões Extras */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => loadData(false)}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E8E2D6] text-xs font-semibold text-[#374151] hover:bg-[#F3EFE6] transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-[#064E3B]" : ""}`} />
              <span>Atualizar</span>
            </button>

            <button
              onClick={() => setIsNewContactOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#064E3B]/90 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Contato</span>
            </button>
          </div>
        </div>

        {/* Barra de Seleção em Lote Manual */}
        {selectedIds.size > 0 && (
          <div className="p-3 rounded-xl bg-[#064E3B] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in duration-150">
            <div className="text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>
                <b>{selectedIds.size}</b> contato(s) PENDENTE(S) selecionado(s) para envio manual em lote
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
              >
                Limpar Seleção
              </button>
              <button
                onClick={() => handleDispatchManualBatch(true)}
                disabled={dispatchingBatch}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-400 text-[#064E3B] hover:bg-emerald-300 text-xs font-bold transition-colors disabled:opacity-50"
              >
                {dispatchingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Disparar Selecionados ({selectedIds.size})</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tabela / Lista de Contatos */}
      <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-[0_2px_12px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Cabeçalho da Lista com Select All */}
        {!isLoading && contacts.length > 0 && (
          <div className="px-4 sm:px-5 py-3 bg-[#FBF9F4] border-b border-[#E8E2D6] flex items-center justify-between text-xs">
            <label className="flex items-center gap-2.5 cursor-pointer select-none font-semibold text-[#374151]">
              <input
                type="checkbox"
                checked={allEligibleSelected}
                disabled={eligibleOnPage.length === 0}
                onChange={toggleSelectAllOnPage}
                className="w-4 h-4 rounded border-[#D1D5DB] text-[#064E3B] focus:ring-[#064E3B] disabled:opacity-40"
              />
              <span>
                Selecionar pendentes desta página ({eligibleOnPage.length})
              </span>
            </label>
            <span className="text-[11px] text-[#6B7280]">
              {pagination.totalFiltered.toLocaleString("pt-BR")} resultado(s) no filtro atual
            </span>
          </div>
        )}

        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-[#064E3B] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#374151]">
              Carregando base de pacientes de Fim de Ano...
            </p>
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F3EFE6] text-[#064E3B] flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#1E1E1E]">Nenhum contato encontrado</h3>
            <p className="text-xs text-[#6B7280]">
              Tente limpar a busca ou alternar os filtros acima.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8E2D6]/60">
            {contacts.map((c) => {
              const isEligible = c.status === "PENDENTE" && c.hasPhone;
              const isSelected = selectedIds.has(c.id);
              const isSendingThis = dispatchingContactId === c.id || c.status === "ENVIANDO";

              return (
                <div
                  key={c.id}
                  className={`p-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                    !c.hasPhone
                      ? "bg-rose-50/30 hover:bg-rose-50/60"
                      : isSelected
                      ? "bg-emerald-50/40"
                      : "hover:bg-[#FBF9F4]/70"
                  }`}
                >
                  {/* Checkbox + Avatar + Nome + Telefone */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={!isEligible}
                      onChange={() => toggleSelectOne(c.id)}
                      className="w-4 h-4 mt-1 sm:mt-0 rounded border-[#D1D5DB] text-[#064E3B] focus:ring-[#064E3B] disabled:opacity-30 shrink-0"
                      title={
                        isEligible
                          ? "Selecionar para disparo em lote"
                          : "Somente contatos PENDENTES com telefone podem ser selecionados"
                      }
                    />

                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                        !c.hasPhone
                          ? "bg-rose-100 text-rose-800 border-rose-200"
                          : c.status === "ENVIADO"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                          : "bg-[#F3EFE6] text-[#064E3B] border-[#E8E2D6]"
                      }`}
                    >
                      {c.patientName.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-[#1E1E1E] truncate">
                          {c.patientName}
                        </h4>
                        {!c.hasPhone && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            <AlertTriangle className="w-3 h-3" />
                            SEM NÚMERO DE TELEFONE
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-[#6B7280] flex-wrap">
                        {c.hasPhone ? (
                          <span className="flex items-center gap-1 font-mono text-[#374151] font-medium">
                            <Phone className="w-3 h-3 text-[#064E3B]" />
                            {c.rawPhone || c.phone}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-bold underline decoration-dashed underline-offset-2"
                          >
                            <Plus className="w-3 h-3" />
                            Clique aqui para adicionar o número de WhatsApp
                          </button>
                        )}

                        {c.sentAt && (
                          <>
                            <span>•</span>
                            <span className="text-[11px] text-emerald-700 font-medium">
                              Enviado em {formatDateTimeBR(c.sentAt)}
                            </span>
                          </>
                        )}

                        {c.errorMessage && (
                          <>
                            <span>•</span>
                            <span className="text-[11px] text-red-700 font-medium truncate max-w-[320px]" title={c.errorMessage}>
                              {c.errorMessage}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Status + Ações */}
                  <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0 pl-7 lg:pl-0">
                    {/* Status Badge */}
                    {!c.hasPhone ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                        <PhoneOff className="w-3 h-3" />
                        Sem Número
                      </span>
                    ) : c.status === "ENVIADO" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Enviado
                      </span>
                    ) : c.status === "ENVIANDO" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Enviando...
                      </span>
                    ) : c.status === "ERRO" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-red-50 text-red-800 border border-red-200">
                        <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                        Erro
                      </span>
                    ) : c.status === "DUPLICADO" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
                        <Copy className="w-3 h-3" />
                        Nº Duplicado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3 h-3 text-amber-600" />
                        Pendente
                      </span>
                    )}

                    {/* Botões de Ação */}
                    <div className="flex items-center gap-1.5">
                      {!c.hasPhone ? (
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition-all shadow-sm active:scale-95"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Por Número</span>
                        </button>
                      ) : c.status === "ENVIADO" ? (
                        <button
                          type="button"
                          onClick={() => setViewingSentContact(c)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E8E2D6] text-xs font-semibold text-[#374151] hover:bg-[#F3EFE6] transition-all"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#064E3B]" />
                          <span>Ver Enviada</span>
                        </button>
                      ) : c.status === "ERRO" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDispatchSingle(c, true)}
                            disabled={isSendingThis}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-all disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            <span>Reenviar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetToPending(c)}
                            className="p-1.5 rounded-xl bg-white border border-[#E8E2D6] text-[#6B7280] hover:bg-[#F3EFE6]"
                            title="Voltar para status PENDENTE"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : c.status === "PENDENTE" ? (
                        <button
                          type="button"
                          onClick={() => handleDispatchSingle(c, false)}
                          disabled={isSendingThis}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#064E3B]/90 transition-all shadow-sm active:scale-95 disabled:opacity-50"
                        >
                          {isSendingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{isSendingThis ? "Enviando..." : "Disparar"}</span>
                        </button>
                      ) : null}

                      {/* Editar Contato */}
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-1.5 rounded-xl bg-white border border-[#E8E2D6] text-[#374151] hover:bg-[#F3EFE6] transition-colors"
                        title="Editar nome ou telefone"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      {/* Excluir Contato */}
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(c)}
                        className="p-1.5 rounded-xl bg-white border border-[#E8E2D6] text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Remover da lista"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Paginação Server-Side */}
        {!isLoading && pagination.totalFiltered > 0 && (
          <div className="p-4 border-t border-[#E8E2D6] bg-[#FBF9F4]/50 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B7280]">
            <div>
              Mostrando <b>{(pagination.page - 1) * pagination.pageSize + 1}</b> a{" "}
              <b>{Math.min(pagination.page * pagination.pageSize, pagination.totalFiltered)}</b> de{" "}
              <b>{pagination.totalFiltered.toLocaleString("pt-BR")}</b> contatos
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                className="p-1.5 rounded-lg border border-[#E8E2D6] bg-white text-[#374151] hover:bg-[#F3EFE6] disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-[#1E1E1E]">
                Página {pagination.page} de {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages}
                className="p-1.5 rounded-lg border border-[#E8E2D6] bg-white text-[#374151] hover:bg-[#F3EFE6] disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal 1: Editar / Adicionar Número do Contato */}
      {editingContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full border border-[#E8E2D6] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E8E2D6] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#064E3B]/10 text-[#064E3B] flex items-center justify-center">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E1E1E]">
                    {editingContact.hasPhone ? "Editar Contato" : "Adicionar Número de WhatsApp"}
                  </h3>
                  <p className="text-[11px] text-[#6B7280]">
                    {editingContact.hasPhone
                      ? "Atualize os dados do paciente na campanha"
                      : "Ao salvar um número válido, o paciente entra automaticamente na fila PENDENTE."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingContact(null)}
                className="p-1 rounded-xl text-gray-400 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditContact} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#374151]">Nome do Paciente</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#374151]">
                  Número de WhatsApp (DDD + Número)
                </label>
                <input
                  type="text"
                  autoFocus
                  value={editPhone}
                  onChange={(e) => setEditPhone(formatPhoneMask(e.target.value))}
                  placeholder="(41) 99999-9999"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
                <p className="text-[10px] text-[#6B7280]">
                  O DDI 55 (Brasil) é adicionado automaticamente para envio no WhatsApp.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingContact(null)}
                  className="px-4 py-2 rounded-xl border border-[#E8E2D6] text-xs font-semibold text-[#374151] hover:bg-[#F3EFE6]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-bold hover:bg-[#064E3B]/90 disabled:opacity-50"
                >
                  {savingContact ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Salvar Contato</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Adicionar Novo Contato Manual */}
      {isNewContactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full border border-[#E8E2D6] shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E8E2D6] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#064E3B] text-white flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E1E1E]">Novo Contato de Fim de Ano</h3>
                  <p className="text-[11px] text-[#6B7280]">
                    Adicione um paciente extra à lista da campanha
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsNewContactOpen(false)}
                className="p-1 rounded-xl text-gray-400 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateContact} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#374151]">Nome Completo</label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#374151]">WhatsApp (opcional)</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(formatPhoneMask(e.target.value))}
                  placeholder="(41) 99999-9999"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl border border-[#E8E2D6] bg-[#FBF9F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewContactOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E8E2D6] text-xs font-semibold text-[#374151] hover:bg-[#F3EFE6]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingContact}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-bold hover:bg-[#064E3B]/90 disabled:opacity-50"
                >
                  {creatingContact ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>Adicionar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Preview de Variação IA (WhatsApp) */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#FBF9F4] rounded-3xl max-w-lg w-full border border-[#E8E2D6] shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E8E2D6] bg-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Wand2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E1E1E]">
                    Simulação de Variação Única (Anti-Spam Meta)
                  </h3>
                  <p className="text-[11px] text-[#6B7280]">
                    Veja como a IA humaniza seu template para cada paciente
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPreviewOpen(false)}
                className="p-1 rounded-xl text-gray-400 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-white border-b border-[#E8E2D6] flex items-center gap-2">
              <span className="text-xs font-semibold text-[#374151] shrink-0">Nome teste:</span>
              <input
                type="text"
                value={previewSampleName}
                onChange={(e) => setPreviewSampleName(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#E8E2D6] bg-[#FBF9F4]"
              />
              <button
                type="button"
                onClick={() => handlePreviewVariation(previewSampleName)}
                disabled={loadingPreview}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#064E3B]/90 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingPreview ? "animate-spin" : ""}`} />
                <span>Gerar Outra</span>
              </button>
            </div>

            <div className="p-5 bg-[#EFEAE2] min-h-[240px] flex flex-col justify-center">
              {loadingPreview ? (
                <div className="text-center space-y-2 py-8">
                  <Loader2 className="w-6 h-6 text-[#064E3B] animate-spin mx-auto" />
                  <p className="text-xs text-[#4B5563] font-medium">
                    Gerando variação humana exclusiva...
                  </p>
                </div>
              ) : (
                <div className="max-w-[95%] bg-white rounded-2xl rounded-tl-sm p-4 shadow-md text-xs text-[#1E1E1E] leading-relaxed whitespace-pre-line border border-black/5">
                  {previewText}
                  <div className="flex items-center justify-end gap-1 text-[10px] text-gray-400 pt-2">
                    <span>Agora</span>
                    <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-white border-t border-[#E8E2D6] flex justify-end">
              <button
                onClick={() => setPreviewOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E8E2D6] text-xs font-semibold text-[#374151] hover:bg-[#F3EFE6]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Ver Mensagem Exata Enviada (Auditoria) */}
      {viewingSentContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#FBF9F4] rounded-3xl max-w-lg w-full border border-[#E8E2D6] shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#E8E2D6] bg-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <CheckCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E1E1E]">
                    Mensagem Enviada — {viewingSentContact.patientName}
                  </h3>
                  <p className="text-[11px] text-[#6B7280]">
                    {viewingSentContact.rawPhone || viewingSentContact.phone} •{" "}
                    {formatDateTimeBR(viewingSentContact.sentAt)}
                    {viewingSentContact.batchId ? ` • Lote: ${viewingSentContact.batchId}` : ""}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingSentContact(null)}
                className="p-1 rounded-xl text-gray-400 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 bg-[#EFEAE2] min-h-[220px] flex flex-col justify-center">
              <div className="max-w-[95%] bg-white rounded-2xl rounded-tl-sm p-4 shadow-md text-xs text-[#1E1E1E] leading-relaxed whitespace-pre-line border border-black/5">
                {viewingSentContact.sentMessage || "Mensagem registrada sem texto."}
                <div className="flex items-center justify-end gap-1 text-[10px] text-gray-400 pt-2">
                  <span>{formatDateTimeBR(viewingSentContact.sentAt)}</span>
                  <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
                </div>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-[#E8E2D6] flex items-center justify-between">
              <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Salvo no contexto da Silv.IA
              </span>
              <button
                onClick={() => setViewingSentContact(null)}
                className="px-4 py-2 rounded-xl border border-[#E8E2D6] text-xs font-semibold text-[#374151] hover:bg-[#F3EFE6]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
