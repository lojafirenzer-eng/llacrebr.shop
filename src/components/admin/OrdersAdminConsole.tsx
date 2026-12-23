import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Database,
  ExternalLink,
  GitMerge,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Package,
  Pencil,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import {
  EMAIL_ETAPA_LABELS,
  EMAIL_ETAPA_VALUES,
  STATUS_ENVIO_VALUES,
  formatDateTimeBrasilia,
  type ComputedTrackingView,
  type EmailEtapa,
  type EmailLogRow,
  type StatusEnvio,
} from "@/lib/orders/tracking";

type AuthMode = "loading" | "env_configured" | "setup_required" | "password_configured";

interface AdminOrderRow {
  id: string;
  external_order_id: string;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string | null;
  amount: number;
  status_pagamento: "Pago" | "Pendente";
  data_pagamento: string | null;
  codigo_rastreio: string;
  codigo_rastreio_real: boolean;
  status_envio: StatusEnvio;
  status_manual?: boolean;
  updated_at: string;
  email_logs: EmailLogRow[];
  tracking: ComputedTrackingView;
  hasSentAny: boolean;
  hasEmailError: boolean;
  latestEmailError: string | null;
  nextDueEtapa: EmailEtapa | null;
}

interface AdminSummary {
  totalOrders: number;
  paidOrders: number;
  awaitingPost: number;
  inTransit: number;
  delivered: number;
  emailErrors: number;
  withoutEmailSent: number;
  pendingDueEmails: number;
}

const ETAPA_OPTIONS: Array<{ value: EmailEtapa | "atual"; label: string }> = [
  { value: "confirmacao", label: "Confirmação do pedido" },
  { value: "postado_1h", label: "Postado no centro logístico (1h)" },
  { value: "em_transito", label: "Pedido em trânsito" },
  { value: "atualizacao_5d", label: "Atualização 5 dias (região)" },
  { value: "entregue", label: "Pedido entregue" },
  { value: "atual", label: "Etapa atual do pedido" },
];

function brl(value: number): string {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatPhoneBR(raw: string | null | undefined): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return digits;
}

function statusBadgeClass(status: StatusEnvio): string {
  switch (status) {
    case "Entregue":
      return "border-[#C9A86A]/25 bg-[#C9A86A]/16 text-[#C9A86A]";
    case "Saiu para entrega":
      return "border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] text-[#1B3B2B]";
    case "Em trânsito":
    case "Objeto postado no centro logístico":
      return "border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] text-[#1B3B2B]";
    default:
      return "border-[#C9A86A]/25 bg-[#1B3B2B]/[0.04] text-[#C9A86A]";
  }
}

export function OrdersAdminConsole() {
  // Admin session Bearer token lives strictly in React state (never localStorage/sessionStorage).
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("loading");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [summary, setSummary] = useState<AdminSummary>({
    totalOrders: 0,
    paidOrders: 0,
    awaitingPost: 0,
    inTransit: 0,
    delivered: 0,
    emailErrors: 0,
    withoutEmailSent: 0,
    pendingDueEmails: 0,
  });
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [resendConfigured, setResendConfigured] = useState(true);
  const [cronSecretConfigured, setCronSecretConfigured] = useState(true);
  const [duplicateCandidatesCount, setDuplicateCandidatesCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Per-row editable drafts
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, StatusEnvio | "auto">>({});
  const [etapaDrafts, setEtapaDrafts] = useState<Record<string, EmailEtapa | "atual">>({});
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [busyRow, setBusyRow] = useState<Record<string, string>>({});

  // Global feedback & action states
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [runningCron, setRunningCron] = useState(false);
  const [reviewingPostagens, setReviewingPostagens] = useState(false);
  const [mergingDuplicates, setMergingDuplicates] = useState(false);
  const [lastReviewReport, setLastReviewReport] = useState<{
    checkedAtBrasilia: string;
    checkedOrders: number;
    statusUpdatedCount: number;
    dueEmails: number;
    sentCount: number;
    errorCount: number;
    upToDateCount: number;
    remainingStagesOrders: number;
    missingEmailCount: number;
    statusUpdates: Array<{
      externalOrderId: string;
      previousStatus: StatusEnvio;
      nextStatus: StatusEnvio;
    }>;
  } | null>(null);
  const [syncingResend, setSyncingResend] = useState(false);
  const [sendingBatch, setSendingBatch] = useState(false);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);

  // Sync Pay Importer
  const [pasteText, setPasteText] = useState("");
  const [importingPaste, setImportingPaste] = useState(false);
  const [seedingInitial, setSeedingInitial] = useState(false);
  const [lastImportSummary, setLastImportSummary] = useState<string | null>(null);

  // Optional test order form
  const [showTestForm, setShowTestForm] = useState(false);
  const [testName, setTestName] = useState("Maria Silva");
  const [testEmail, setTestEmail] = useState("");
  const [testPhone, setTestPhone] = useState("11999998888");
  const [testAmount, setTestAmount] = useState("109.90");
  const [testHoursAgo, setTestHoursAgo] = useState("0");
  const [testSendEmail, setTestSendEmail] = useState(false);
  const [creatingTest, setCreatingTest] = useState(false);

  useEffect(() => {
    void fetch("/api/admin/auth")
      .then((r) => r.json())
      .then((res) => {
        if (res?.mode) setAuthMode(res.mode as AuthMode);
        else setAuthMode("password_configured");
      })
      .catch(() => setAuthMode("password_configured"));
  }, []);

  const syncDrafts = useCallback((rows: AdminOrderRow[]) => {
    setCodeDrafts((prev) => {
      const next = { ...prev };
      for (const o of rows) {
        if (next[o.id] === undefined) {
          next[o.id] = o.codigo_rastreio_real ? o.codigo_rastreio : "";
        }
      }
      return next;
    });
    setStatusDrafts((prev) => {
      const next = { ...prev };
      for (const o of rows) {
        next[o.id] = o.status_manual ? o.status_envio : "auto";
      }
      return next;
    });
    setEtapaDrafts((prev) => {
      const next = { ...prev };
      for (const o of rows) {
        if (!next[o.id]) {
          next[o.id] = o.nextDueEtapa ?? "postado_1h";
        }
      }
      return next;
    });
    setEmailDrafts((prev) => {
      const next = { ...prev };
      for (const o of rows) {
        if (next[o.id] === undefined) {
          next[o.id] = o.cliente_email || "";
        }
      }
      return next;
    });
  }, []);

  const handleSessionExpiredIf401 = useCallback((res: Response): boolean => {
    if (res.status === 401) {
      setAuthToken(null);
      setAuthError("Sua sessão expirou. Digite a senha novamente para continuar.");
      return true;
    }
    return false;
  }, []);

  const fetchOrders = useCallback(
    async (token: string, q = searchQuery, status = statusFilter) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (status && status !== "all") params.set("status", status);
        const res = await fetch(`/api/admin/pedidos?${params.toString()}`, {
          headers: { authorization: `Bearer ${token}` },
        });
        if (handleSessionExpiredIf401(res)) {
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          summary?: AdminSummary;
          orders?: AdminOrderRow[];
          supabaseConfigured?: boolean;
          resendConfigured?: boolean;
          cronSecretConfigured?: boolean;
          duplicateCandidatesCount?: number;
          error?: string;
        };
        if (typeof data.supabaseConfigured === "boolean") {
          setSupabaseConfigured(data.supabaseConfigured);
        }
        if (typeof data.resendConfigured === "boolean") {
          setResendConfigured(data.resendConfigured);
        }
        if (typeof data.cronSecretConfigured === "boolean") {
          setCronSecretConfigured(data.cronSecretConfigured);
        }
        if (typeof data.duplicateCandidatesCount === "number") {
          setDuplicateCandidatesCount(data.duplicateCandidatesCount);
        }
        if (!res.ok && data.error) {
          setFeedback({ type: "error", message: data.error });
        }
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.orders)) {
          setOrders(data.orders);
          syncDrafts(data.orders);
        }
      } catch {
        setFeedback({ type: "error", message: "Não foi possível carregar os pedidos do Supabase." });
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, statusFilter, syncDrafts, handleSessionExpiredIf401],
  );

  useEffect(() => {
    if (authToken) {
      void fetchOrders(authToken, searchQuery, statusFilter);
    }
  }, [authToken, searchQuery, statusFilter, fetchOrders]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError("");
    if (authMode === "setup_required" && password !== confirmPassword) {
      setAuthError("As senhas não coincidem.");
      return;
    }
    setAuthSubmitting(true);
    try {
      const action = authMode === "setup_required" ? "setup" : "login";
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, password }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        mode?: AuthMode;
      };
      if (!res.ok || !body.token) {
        setAuthError(body.error || "Senha incorreta ou acesso negado.");
        return;
      }
      setAuthToken(body.token);
      setPassword("");
      setConfirmPassword("");
      if (body.mode) setAuthMode(body.mode);
    } catch {
      setAuthError("Erro de conexão ao autenticar.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    if (authToken) {
      await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ action: "logout" }),
      }).catch(() => {});
    }
    setAuthToken(null);
    setOrders([]);
    setFeedback(null);
  }

  function applyOrderUpdate(updatedOrder?: AdminOrderRow, nextSummary?: AdminSummary) {
    if (nextSummary) setSummary(nextSummary);
    if (!updatedOrder) return;
    setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
    setCodeDrafts((prev) => ({
      ...prev,
      [updatedOrder.id]: updatedOrder.codigo_rastreio_real ? updatedOrder.codigo_rastreio : "",
    }));
    setStatusDrafts((prev) => ({
      ...prev,
      [updatedOrder.id]: updatedOrder.status_manual ? updatedOrder.status_envio : "auto",
    }));
  }

  async function handleImportSyncPayPaste(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    if (pasteText.trim().length < 10) {
      setFeedback({
        type: "error",
        message: "Cole as linhas da tabela da Sync Pay antes de processar.",
      });
      return;
    }
    setImportingPaste(true);
    setFeedback(null);
    setLastImportSummary(null);
    try {
      const res = await fetch("/api/admin/importar", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action: "paste", rawText: pasteText }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        summary?: AdminSummary;
        orders?: AdminOrderRow[];
      };
      if (!res.ok || !body.ok) {
        setFeedback({ type: "error", message: body.error || "Falha ao importar tabela da Sync Pay." });
        return;
      }
      if (body.summary) setSummary(body.summary);
      if (Array.isArray(body.orders)) {
        setOrders(body.orders);
        syncDrafts(body.orders);
      }
      const msg = body.message || "Importação concluída no Supabase.";
      setLastImportSummary(msg);
      setFeedback({ type: "success", message: msg });
      setPasteText("");
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao importar pedidos." });
    } finally {
      setImportingPaste(false);
    }
  }

  async function handleSeedInitialOrders() {
    if (!authToken) return;
    setSeedingInitial(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/importar", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action: "seed" }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        summary?: AdminSummary;
        orders?: AdminOrderRow[];
      };
      if (!res.ok || !body.ok) {
        setFeedback({ type: "error", message: body.error || "Não foi possível importar os 8 pedidos iniciais." });
        return;
      }
      if (body.summary) setSummary(body.summary);
      if (Array.isArray(body.orders)) {
        setOrders(body.orders);
        syncDrafts(body.orders);
      }
      const msg = body.message || "8 pedidos iniciais salvos no Supabase.";
      setLastImportSummary(msg);
      setFeedback({ type: "success", message: msg });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao carregar seed inicial." });
    } finally {
      setSeedingInitial(false);
    }
  }

  async function handleSyncResend() {
    if (!authToken) return;
    setSyncingResend(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sincronizar-resend", {
        method: "POST",
        headers: { authorization: `Bearer ${authToken}` },
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        errorMessage?: string | null;
        totalResendChecked?: number;
        matchedFromLacre?: number;
        insertedLogs?: number;
        alreadySynced?: number;
        summary?: AdminSummary;
        orders?: AdminOrderRow[];
      };
      if (body.summary) setSummary(body.summary);
      if (Array.isArray(body.orders)) {
        setOrders(body.orders);
        syncDrafts(body.orders);
      }
      if (!res.ok || !body.ok) {
        setFeedback({
          type: "error",
          message: body.errorMessage || body.error || "Falha ao sincronizar com a API do Resend.",
        });
        return;
      }
      setFeedback({
        type: "success",
        message: `Resend sincronizado: ${body.totalResendChecked ?? 0} e-mails lidos · ${body.matchedFromLacre ?? 0} de vendas@lacrebr.shop · ${body.insertedLogs ?? 0} novos logs salvos no Supabase · ${body.alreadySynced ?? 0} já estavam registrados.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao sincronizar com o Resend." });
    } finally {
      setSyncingResend(false);
    }
  }

  async function handleSendBatchPending() {
    if (!authToken) return;
    setConfirmBatchOpen(false);
    setSendingBatch(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/enviar-email", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ batch: true }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        checkedOrders?: number;
        dueEmails?: number;
        sentCount?: number;
        errorCount?: number;
        summary?: AdminSummary;
        orders?: AdminOrderRow[];
      };
      if (body.summary) setSummary(body.summary);
      if (Array.isArray(body.orders)) {
        setOrders(body.orders);
        syncDrafts(body.orders);
      }
      if (!res.ok && body.error) {
        setFeedback({ type: "error", message: body.error });
        return;
      }
      setFeedback({
        type: (body.errorCount ?? 0) > 0 ? "error" : "success",
        message: `Envio em lote concluído: ${body.checkedOrders ?? 0} pedidos pagos verificados · ${body.dueEmails ?? 0} pendentes · ${body.sentCount ?? 0} e-mails enviados · ${body.errorCount ?? 0} erros.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão durante o disparo em lote." });
    } finally {
      setSendingBatch(false);
    }
  }

  async function handleRevisarPostagens() {
    if (!authToken) return;
    setReviewingPostagens(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/revisar-postagens", {
        method: "POST",
        headers: { authorization: `Bearer ${authToken}` },
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        checkedAtBrasilia?: string;
        checkedOrders?: number;
        statusUpdatedCount?: number;
        statusUpdates?: Array<{
          externalOrderId: string;
          previousStatus: StatusEnvio;
          nextStatus: StatusEnvio;
        }>;
        dueEmails?: number;
        sentCount?: number;
        errorCount?: number;
        upToDateCount?: number;
        remainingStagesOrders?: number;
        missingEmailCount?: number;
        duplicateCandidatesCount?: number;
        summary?: AdminSummary;
        orders?: AdminOrderRow[];
      };
      if (body.summary) setSummary(body.summary);
      if (typeof body.duplicateCandidatesCount === "number") {
        setDuplicateCandidatesCount(body.duplicateCandidatesCount);
      }
      if (Array.isArray(body.orders)) {
        setOrders(body.orders);
        syncDrafts(body.orders);
      }
      if (!res.ok && body.error) {
        setFeedback({ type: "error", message: body.error });
        return;
      }
      setLastReviewReport({
        checkedAtBrasilia: body.checkedAtBrasilia || formatDateTimeBrasilia(Date.now()),
        checkedOrders: body.checkedOrders ?? 0,
        statusUpdatedCount: body.statusUpdatedCount ?? 0,
        dueEmails: body.dueEmails ?? 0,
        sentCount: body.sentCount ?? 0,
        errorCount: body.errorCount ?? 0,
        upToDateCount: body.upToDateCount ?? 0,
        remainingStagesOrders: body.remainingStagesOrders ?? 0,
        missingEmailCount: body.missingEmailCount ?? 0,
        statusUpdates: body.statusUpdates ?? [],
      });
      setFeedback({
        type: (body.errorCount ?? 0) > 0 ? "error" : "success",
        message: `Postagens revisadas (${body.checkedAtBrasilia || "agora"}): ${body.checkedOrders ?? 0} pagos conferidos · ${body.statusUpdatedCount ?? 0} status atualizados no Supabase · ${body.sentCount ?? 0} e-mails disparados · ${body.errorCount ?? 0} erros.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao revisar postagens." });
    } finally {
      setReviewingPostagens(false);
    }
  }

  async function handleMergeDuplicates() {
    if (!authToken) return;
    setMergingDuplicates(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/mesclar-duplicados", {
        method: "POST",
        headers: { authorization: `Bearer ${authToken}` },
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        groupsMerged?: number;
        duplicatesRemoved?: number;
        logsMigrated?: number;
        promotedToPaid?: number;
        duplicateCandidatesCount?: number;
        summary?: AdminSummary;
        orders?: AdminOrderRow[];
      };
      if (body.summary) setSummary(body.summary);
      if (typeof body.duplicateCandidatesCount === "number") {
        setDuplicateCandidatesCount(body.duplicateCandidatesCount);
      }
      if (Array.isArray(body.orders)) {
        setOrders(body.orders);
        syncDrafts(body.orders);
      }
      if (!res.ok || !body.ok) {
        setFeedback({ type: "error", message: body.error || "Não foi possível mesclar duplicados." });
        return;
      }
      if ((body.groupsMerged ?? 0) === 0) {
        setFeedback({
          type: "success",
          message: "Nenhum pedido duplicado encontrado no Supabase. Sua base está limpa!",
        });
      } else {
        setFeedback({
          type: "success",
          message: `Duplicados consolidados: ${body.groupsMerged ?? 0} grupo(s) mesclado(s) · ${body.duplicatesRemoved ?? 0} registro(s) redundante(s) removido(s) · ${body.promotedToPaid ?? 0} pedido(s) promovido(s) para Pago · ${body.logsMigrated ?? 0} log(s) preservado(s).`,
        });
      }
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao mesclar pedidos duplicados." });
    } finally {
      setMergingDuplicates(false);
    }
  }

  async function handleSaveClienteEmail(order: AdminOrderRow) {
    if (!authToken) return;
    const raw = (emailDrafts[order.id] ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      setFeedback({ type: "error", message: "Informe um endereço de e-mail válido antes de salvar." });
      return;
    }
    setBusyRow((p) => ({ ...p, [order.id]: "email_edit" }));
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/pedidos", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          action: "cliente_email",
          orderId: order.id,
          clienteEmail: raw,
        }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: AdminOrderRow;
        summary?: AdminSummary;
        duplicateCandidatesCount?: number;
      };
      if (!res.ok || !body.ok) {
        setFeedback({ type: "error", message: body.error || "Não foi possível atualizar o e-mail." });
        return;
      }
      if (typeof body.duplicateCandidatesCount === "number") {
        setDuplicateCandidatesCount(body.duplicateCandidatesCount);
      }
      applyOrderUpdate(body.order, body.summary);
      setEditingEmailId(null);
      setFeedback({
        type: "success",
        message: `E-mail de ${order.external_order_id} atualizado para ${raw} no Supabase.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao salvar o e-mail do cliente." });
    } finally {
      setBusyRow((p) => {
        const next = { ...p };
        delete next[order.id];
        return next;
      });
    }
  }

  async function handleSaveTrackingCode(order: AdminOrderRow) {
    if (!authToken) return;
    setBusyRow((p) => ({ ...p, [order.id]: "save_code" }));
    setFeedback(null);
    try {
      const raw = (codeDrafts[order.id] ?? "").trim();
      const res = await fetch("/api/admin/pedidos", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          action: "tracking_code",
          orderId: order.id,
          codigoRastreioReal: raw || null,
        }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: AdminOrderRow;
        summary?: AdminSummary;
      };
      if (!res.ok || !body.ok) {
        setFeedback({ type: "error", message: body.error || "Não foi possível salvar o código." });
        return;
      }
      applyOrderUpdate(body.order, body.summary);
      setFeedback({
        type: "success",
        message: raw
          ? `Código real ${raw.toUpperCase()} salvo no Supabase para ${order.external_order_id}.`
          : `Código real removido de ${order.external_order_id}. Voltou para o código interno ${body.order?.codigo_rastreio}.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao salvar código de rastreio." });
    } finally {
      setBusyRow((p) => {
        const next = { ...p };
        delete next[order.id];
        return next;
      });
    }
  }

  async function handleSaveAndSendPosted(order: AdminOrderRow) {
    if (!authToken) return;
    const raw = (codeDrafts[order.id] ?? "").trim();
    if (raw.length < 6) {
      setFeedback({
        type: "error",
        message: "Cole o código real dos Correios (mínimo 6 caracteres) antes de clicar em Salvar Código e Enviar Postagem.",
      });
      return;
    }
    setBusyRow((p) => ({ ...p, [order.id]: "postar" }));
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/postar", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ orderId: order.id, codigoRastreioReal: raw }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: AdminOrderRow;
        summary?: AdminSummary;
        emailOutcome?: {
          ok: boolean;
          resendId: string | null;
          errorMessage: string | null;
          trackingCodeUsed: string;
        };
      };
      if (body.order) applyOrderUpdate(body.order, body.summary);
      if (!res.ok) {
        setFeedback({ type: "error", message: body.error || "Erro ao salvar postagem." });
        return;
      }
      if (body.emailOutcome?.ok) {
        setFeedback({
          type: "success",
          message: `Código ${body.emailOutcome.trackingCodeUsed} salvo no Supabase e e-mail de postagem enviado via Resend${body.emailOutcome.resendId ? ` (ID: ${body.emailOutcome.resendId})` : ""}!`,
        });
      } else {
        setFeedback({
          type: "error",
          message: `Código salvo no pedido ${order.external_order_id}, mas o Resend retornou erro: ${body.emailOutcome?.errorMessage || "falha no disparo"}`,
        });
      }
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao salvar e enviar postagem." });
    } finally {
      setBusyRow((p) => {
        const next = { ...p };
        delete next[order.id];
        return next;
      });
    }
  }

  async function handleUpdateStatus(order: AdminOrderRow) {
    if (!authToken) return;
    setBusyRow((p) => ({ ...p, [order.id]: "status" }));
    setFeedback(null);
    try {
      const selected = statusDrafts[order.id] ?? "auto";
      const res = await fetch("/api/admin/pedidos", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          action: "status",
          orderId: order.id,
          statusEnvio: selected === "auto" ? null : selected,
        }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: AdminOrderRow;
        summary?: AdminSummary;
      };
      if (!res.ok || !body.ok) {
        setFeedback({ type: "error", message: body.error || "Não foi possível atualizar o status." });
        return;
      }
      applyOrderUpdate(body.order, body.summary);
      setFeedback({
        type: "success",
        message:
          selected === "auto"
            ? `Pedido ${order.external_order_id} voltou para progressão automática por tempo.`
            : `Status de ${order.external_order_id} atualizado para "${selected}" no Supabase.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao atualizar status." });
    } finally {
      setBusyRow((p) => {
        const next = { ...p };
        delete next[order.id];
        return next;
      });
    }
  }

  async function handleManualEmail(order: AdminOrderRow, etapa: EmailEtapa | "atual") {
    if (!authToken) return;
    setBusyRow((p) => ({ ...p, [order.id]: `email_${etapa}` }));
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/enviar-email", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ orderId: order.id, etapa }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: AdminOrderRow;
        summary?: AdminSummary;
        emailOutcome?: {
          ok: boolean;
          etapa: EmailEtapa;
          resendId: string | null;
          errorMessage: string | null;
        };
      };
      if (body.order) applyOrderUpdate(body.order, body.summary);
      if (!res.ok && body.error) {
        setFeedback({ type: "error", message: body.error });
        return;
      }
      if (body.emailOutcome?.ok) {
        const label = EMAIL_ETAPA_LABELS[body.emailOutcome.etapa];
        setFeedback({
          type: "success",
          message: `E-mail "${label}" enviado via Resend para ${order.cliente_email}${body.emailOutcome.resendId ? ` (ID: ${body.emailOutcome.resendId})` : ""}.`,
        });
      } else {
        setFeedback({
          type: "error",
          message: `Falha ao enviar e-mail para ${order.cliente_email || "pedido sem e-mail"}: ${body.emailOutcome?.errorMessage || "erro no Resend"}`,
        });
      }
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao chamar /api/admin/enviar-email." });
    } finally {
      setBusyRow((p) => {
        const next = { ...p };
        delete next[order.id];
        return next;
      });
    }
  }

  async function handleRunCronNow() {
    if (!authToken) return;
    setRunningCron(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/rastreio/atualizar", {
        method: "POST",
        headers: { authorization: `Bearer ${authToken}` },
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        checkedAtBrasilia?: string;
        checkedOrders?: number;
        statusUpdatedCount?: number;
        dueEmails?: number;
        sentCount?: number;
        errorCount?: number;
      };
      if (!res.ok && body.error) {
        setFeedback({ type: "error", message: body.error || "Falha ao executar Cron." });
        return;
      }
      await fetchOrders(authToken);
      setFeedback({
        type: (body.errorCount ?? 0) > 0 ? "error" : "success",
        message: `Cron processado (${body.checkedAtBrasilia || "agora"}): ${body.checkedOrders ?? 0} pagos verificados · ${body.statusUpdatedCount ?? 0} status atualizados · ${body.sentCount ?? 0} e-mails enviados · ${body.errorCount ?? 0} erros.`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro de conexão ao executar o Cron." });
    } finally {
      setRunningCron(false);
    }
  }

  async function handleCreateTestOrder(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setCreatingTest(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/pedidos", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          action: "create_test",
          clienteNome: testName,
          clienteEmail: testEmail,
          clienteTelefone: testPhone,
          amount: Number(testAmount.replace(",", ".")) || 109.9,
          hoursAgo: Number(testHoursAgo) || 0,
          sendConfirmationEmail: testSendEmail,
        }),
      });
      if (handleSessionExpiredIf401(res)) return;
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: AdminOrderRow;
        emailOutcome?: { ok: boolean; errorMessage: string | null } | null;
      };
      if (!res.ok || !body.ok || !body.order) {
        setFeedback({ type: "error", message: body.error || "Não foi possível criar pedido de teste." });
        return;
      }
      setShowTestForm(false);
      await fetchOrders(authToken);
      setFeedback({
        type: body.emailOutcome && !body.emailOutcome.ok ? "error" : "success",
        message: `Pedido de teste ${body.order.external_order_id} salvo no Supabase (rastreio ${body.order.codigo_rastreio}).${
          body.emailOutcome
            ? body.emailOutcome.ok
              ? " E-mail de confirmação enviado via Resend!"
              : ` Erro Resend: ${body.emailOutcome.errorMessage}`
            : ""
        }`,
      });
    } catch {
      setFeedback({ type: "error", message: "Erro ao criar pedido de teste." });
    } finally {
      setCreatingTest(false);
    }
  }

  // Tela de login / autenticação
  if (!authToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF9F5] px-4 py-10 text-[#1B3B2B]">
        <div className="w-full max-w-md rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 shadow-[0_12px_36px_rgba(27, 59, 43, 0.08)] sm:p-8">
          <div className="flex items-center justify-between">
            <img src="/logo-lacre.png" alt="Lacrê" width={108} height={30} className="h-7 w-auto" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1B3B2B]/[0.04] px-2.5 py-1 text-[11px] font-bold text-[#C9A86A]">
              <Lock className="size-3" aria-hidden="true" />
              Área Restrita
            </span>
          </div>

          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-[#1B3B2B]">
            Painel Admin Lacrê
          </h1>
          <p className="mt-1.5 text-sm text-[#1B3B2B]/70">
            {authMode === "setup_required"
              ? "Configure a senha inicial do painel ou defina a variável de ambiente ADMIN_PASSWORD."
              : "Entre com a senha configurada em ADMIN_PASSWORD para gerenciar pedidos no Supabase, rastreio e e-mails."}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-pass" className="block text-xs font-bold uppercase tracking-wide text-[#1B3B2B]/60">
                {authMode === "setup_required" ? "Nova senha (mín. 8 caracteres)" : "Senha de administrador"}
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Digite a senha do painel"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3.5 text-sm text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none focus:ring-3 focus:ring-[#C9A86A]/15"
              />
            </div>

            {authMode === "setup_required" ? (
              <div>
                <label
                  htmlFor="admin-pass-confirm"
                  className="block text-xs font-bold uppercase tracking-wide text-[#1B3B2B]/60"
                >
                  Confirmar senha
                </label>
                <input
                  id="admin-pass-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="mt-1.5 h-12 w-full rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3.5 text-sm text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none focus:ring-3 focus:ring-[#C9A86A]/15"
                />
              </div>
            ) : null}

            {authError ? (
              <p role="alert" className="rounded-xl border border-[#C9A86A]/25 bg-[#1B3B2B]/[0.04] px-3.5 py-2.5 text-xs font-semibold text-[#C9A86A]">
                {authError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={authSubmitting || authMode === "loading"}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B3B2B] px-4 py-3 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
            >
              {authSubmitting ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              {authMode === "setup_required" ? "Criar senha e entrar" : "Entrar no painel"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-[#1B3B2B]/12 pt-4 text-xs text-[#1B3B2B]/60">
            <a href="/" className="inline-flex items-center gap-1 font-semibold hover:text-[#C9A86A]">
              <ArrowLeft className="size-3.5" />
              Voltar para a loja
            </a>
            <a href="/admin/recuperacao" className="font-semibold hover:text-[#C9A86A]">
              Painel de Recuperação →
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1B3B2B]">
      {/* Modal de confirmação antes de disparar e-mails em lote */}
      {confirmBatchOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B2B]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 shadow-2xl">
            <h2 id="batch-modal-title" className="text-lg font-extrabold text-[#1B3B2B]">
              Confirmar envio em lote via Resend
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#1B3B2B]/70">
              Serão processados{" "}
              <strong className="font-extrabold text-[#C9A86A]">
                {summary.pendingDueEmails} pedido(s) pago(s)
              </strong>{" "}
              que possuem etapa de e-mail pendente no Supabase (ex.: confirmação ou atualização de envio).
            </p>
            <p className="mt-2 rounded-xl border border-[#C9A86A]/25 bg-[#C9A86A]/16 px-3.5 py-2.5 text-xs text-[#C9A86A]">
              Proteção anti-duplicidade ativa: clientes que já receberam a etapa em{" "}
              <code className="font-mono font-bold">email_logs</code> não serão enviados novamente.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmBatchOpen(false)}
                className="min-h-[42px] rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 py-2 text-xs font-bold text-[#1B3B2B] hover:bg-[#FBF9F5]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={sendingBatch}
                onClick={() => void handleSendBatchPending()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
              >
                {sendingBatch ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                Confirmar e enviar agora ({summary.pendingDueEmails})
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Cabeçalho fixo do painel */}
      <header className="sticky top-0 z-30 border-b border-[#1B3B2B]/12 bg-[#FBF9F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <a href="/" aria-label="Lacrê">
              <img src="/logo-lacre.png" alt="Lacrê" width={96} height={28} className="h-7 w-auto" />
            </a>
            <div className="h-5 w-px bg-[#1B3B2B]/[0.04]" />
            <div>
              <h1 className="text-sm font-extrabold text-[#1B3B2B] sm:text-base">
                Admin · Pedidos, Rastreio & E-mails (Supabase)
              </h1>
              <p className="hidden text-xs text-[#1B3B2B]/60 sm:block">
                Importação Sync Pay, códigos Correios, histórico Resend e fuso de Brasília
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/admin/chat"
              className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#FBF9F5]"
            >
              Conversas & IA
            </a>
            <a
              href="/admin/recuperacao"
              className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#FBF9F5]"
            >
              Recuperação & Gateways
            </a>
            <button
              type="button"
              onClick={() => setShowTestForm((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#FBF9F5]"
            >
              <Plus className="size-3.5" />
              Pedido teste
            </button>
            <button
              type="button"
              onClick={() => void handleRevisarPostagens()}
              disabled={reviewingPostagens || !supabaseConfigured}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B] disabled:opacity-50"
            >
              {reviewingPostagens ? <Loader2 className="size-3.5 animate-spin" /> : <CalendarCheck className="size-3.5" />}
              Revisar Postagens
            </button>
            <button
              type="button"
              onClick={() => void handleMergeDuplicates()}
              disabled={mergingDuplicates || !supabaseConfigured}
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                duplicateCandidatesCount > 0
                  ? "border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] text-[#1B3B2B] hover:bg-[#1B3B2B]/[0.05]"
                  : "border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B] hover:bg-[#FBF9F5]"
              }`}
            >
              {mergingDuplicates ? <Loader2 className="size-3.5 animate-spin" /> : <GitMerge className="size-3.5" />}
              Mesclar duplicados{duplicateCandidatesCount > 0 ? ` (${duplicateCandidatesCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() => void handleSyncResend()}
              disabled={syncingResend || !supabaseConfigured}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/[0.05] disabled:opacity-50"
            >
              {syncingResend ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />}
              Sincronizar com Resend
            </button>
            <button
              type="button"
              onClick={() => setConfirmBatchOpen(true)}
              disabled={sendingBatch || summary.pendingDueEmails === 0 || !supabaseConfigured}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#C9A86A] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-50"
            >
              {sendingBatch ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
              Enviar p/ pagos pendentes ({summary.pendingDueEmails})
            </button>
            <button
              type="button"
              onClick={() => void handleRunCronNow()}
              disabled={runningCron || !supabaseConfigured}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B] disabled:opacity-50"
            >
              {runningCron ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
              Processar Cron
            </button>
            <button
              type="button"
              onClick={() => authToken && void fetchOrders(authToken)}
              disabled={loading}
              aria-label="Atualizar pedidos"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B] hover:bg-[#FBF9F5]"
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C9A86A]/25 bg-[#1B3B2B]/[0.04] px-3 py-1.5 text-xs font-bold text-[#C9A86A] hover:bg-[#C9A86A]/16"
            >
              <LogOut className="size-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
        {!supabaseConfigured ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#C9A86A]/25 bg-[#C9A86A]/16 px-4 py-3.5 text-xs text-[#1B3B2B]">
            <Database className="mt-0.5 size-4 shrink-0 text-[#C9A86A]" />
            <div>
              <strong>SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configuradas neste ambiente.</strong>{" "}
              Adicione ambas as variáveis na Vercel e execute o SQL em <code className="font-mono">supabase/schema.sql</code>{" "}
              no SQL Editor do Supabase para ativar a persistência dos pedidos e logs de e-mail.
            </div>
          </div>
        ) : null}

        {!resendConfigured ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] px-4 py-3 text-xs text-[#1B3B2B]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#1B3B2B]" />
            <div>
              <strong>RESEND_API_KEY não detectada neste ambiente.</strong> A importação e gestão de pedidos no
              Supabase continuam funcionando normalmente, mas disparos e sincronização no Resend exigem a chave.
            </div>
          </div>
        ) : null}

        {supabaseConfigured && !cronSecretConfigured ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] px-4 py-3 text-xs text-[#1B3B2B]">
            <Clock className="mt-0.5 size-4 shrink-0 text-[#1B3B2B]" />
            <div>
              <strong>CRON_SECRET não configurado na Vercel:</strong> os botões <strong>Revisar Postagens</strong> e{" "}
              <strong>Processar Cron</strong> aqui no painel funcionam normalmente, mas para o agendamento automático de
              hora em hora da Vercel rodar sozinho, adicione a variável <code className="font-mono font-bold">CRON_SECRET</code> nas
              configurações do projeto na Vercel.
            </div>
          </div>
        ) : null}

        {lastReviewReport ? (
          <div className="rounded-2xl border border-[#C9A86A]/25 bg-[#C9A86A]/16 p-4 text-xs text-[#1B3B2B] shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-[#C9A86A]">
                <CalendarCheck className="size-4 shrink-0 text-[#C9A86A]" />
                <span>Relatório de Revisão de Postagens · {lastReviewReport.checkedAtBrasilia} (Brasília)</span>
              </div>
              <button
                type="button"
                onClick={() => setLastReviewReport(null)}
                className="text-xs font-bold text-[#C9A86A] underline"
              >
                Ocultar
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-[#C9A86A]/25 bg-[#FBF9F5] px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-[#1B3B2B]/60">Pagos conferidos</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#1B3B2B]">
                  {lastReviewReport.checkedOrders}
                </p>
              </div>
              <div className="rounded-xl border border-[#C9A86A]/25 bg-[#FBF9F5] px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-[#1B3B2B]/60">Status atualizados DB</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#1B3B2B]">
                  {lastReviewReport.statusUpdatedCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#C9A86A]/25 bg-[#FBF9F5] px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-[#1B3B2B]/60">E-mails disparados</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#C9A86A]">
                  {lastReviewReport.sentCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#C9A86A]/25 bg-[#FBF9F5] px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-[#1B3B2B]/60">Já estavam em dia</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#1B3B2B]">
                  {lastReviewReport.upToDateCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#C9A86A]/25 bg-[#FBF9F5] px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-[#1B3B2B]/60">Próx. etapa na fila</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#1B3B2B]">
                  {lastReviewReport.remainingStagesOrders}
                </p>
              </div>
              <div className="rounded-xl border border-[#C9A86A]/25 bg-[#FBF9F5] px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-[#1B3B2B]/60">Sem e-mail / Erros</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#C9A86A]">
                  {lastReviewReport.missingEmailCount} / {lastReviewReport.errorCount}
                </p>
              </div>
            </div>
            {lastReviewReport.remainingStagesOrders > 0 ? (
              <p className="mt-2.5 text-[11px] text-[#C9A86A]">
                <strong>{lastReviewReport.remainingStagesOrders} pedido(s)</strong> antigo(s) receberam a primeira etapa
                agora e ainda têm etapas seguintes na programação — clique em <strong>Revisar Postagens</strong> novamente
                ou aguarde o próximo Cron automático de 1h em 1h para avançar sem spam.
              </p>
            ) : null}
            {lastReviewReport.missingEmailCount > 0 ? (
              <p className="mt-1 text-[11px] text-[#1B3B2B]">
                <strong>{lastReviewReport.missingEmailCount} pedido(s) pago(s)</strong> estão sem e-mail válido. Clique em{" "}
                <strong>Mesclar duplicados</strong> ou use <strong>Editar e-mail</strong> no card do pedido para regularizar.
              </p>
            ) : null}
          </div>
        ) : null}

        {feedback ? (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === "success"
                ? "border-[#C9A86A]/25 bg-[#C9A86A]/16 text-[#C9A86A]"
                : "border-[#C9A86A]/25 bg-[#C9A86A]/16 text-[#C9A86A]"
            }`}
          >
            <div className="flex items-start gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#C9A86A]" />
              ) : (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#C9A86A]" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="shrink-0 text-xs font-bold underline"
            >
              Fechar
            </button>
          </div>
        ) : null}

        {/* Cards de resumo no topo */}
        <section aria-label="Resumo dos pedidos" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 text-left transition-colors hover:bg-[#FBF9F5]"
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">Total pagos</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#C9A86A]">{summary.paidOrders}</p>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("Aguardando postagem")}
            className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 text-left transition-colors hover:bg-[#FBF9F5]"
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">Aguardando postagem</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#C9A86A]">{summary.awaitingPost}</p>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("Em trânsito")}
            className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 text-left transition-colors hover:bg-[#FBF9F5]"
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">Em trânsito</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#1B3B2B]">{summary.inTransit}</p>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("Entregue")}
            className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 text-left transition-colors hover:bg-[#FBF9F5]"
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">Entregues</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#C9A86A]">{summary.delivered}</p>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === "sem_email" ? "all" : "sem_email"))}
            className={`rounded-xl border p-4 text-left transition-colors ${
              statusFilter === "sem_email"
                ? "border-[#C9A86A] bg-[#1B3B2B]/[0.05]"
                : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:bg-[#FBF9F5]"
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]">Sem e-mail enviado</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#1B3B2B]">
              {summary.withoutEmailSent}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === "email_error" ? "all" : "email_error"))}
            className={`rounded-xl border p-4 text-left transition-colors ${
              summary.emailErrors > 0 || statusFilter === "email_error"
                ? "border-[#C9A86A]/25 bg-[#C9A86A]/16 hover:bg-[#C9A86A]/16"
                : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:bg-[#FBF9F5]"
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#C9A86A]">Erros de e-mail</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#C9A86A]">{summary.emailErrors}</p>
          </button>
        </section>

        {/* Área dedicada: Importar pedidos colando da tabela (Sync Pay) */}
        <section className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#1B3B2B] sm:text-base">
                <ClipboardPaste className="size-4 text-[#C9A86A]" />
                Importar pedidos colando da tabela (Sync Pay)
              </h2>
              <p className="mt-0.5 text-xs text-[#1B3B2B]/70">
                Copie as linhas da tela de transações da Sync Pay e cole abaixo. O sistema salva{" "}
                <strong>somente os pedidos com status Pago</strong> no Supabase (via UPSERT sem duplicar, preservando
                códigos reais e logs de e-mail) e ignora automaticamente os <strong>Pendentes</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSeedInitialOrders()}
              disabled={seedingInitial || !supabaseConfigured}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3.5 py-2 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A] disabled:opacity-50"
            >
              {seedingInitial ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5 text-[#C9A86A]" />
              )}
              Importar 8 pedidos iniciais (Seed)
            </button>
          </div>

          <form onSubmit={handleImportSyncPayPaste} className="mt-3.5 space-y-3">
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Cole aqui as linhas copiadas da tabela da Sync Pay (Nome, E-mail, Telefone, Valor R$, Data/Hora e Status Pago/Pendente)...`}
              className="w-full rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3 font-mono text-xs text-[#1B3B2B] placeholder:text-[#1B3B2B]/45 focus:border-[#C9A86A] focus:outline-none focus:ring-3 focus:ring-[#C9A86A]/15"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#1B3B2B]/60">
                {lastImportSummary ? (
                  <span className="font-bold text-[#C9A86A]">{lastImportSummary}</span>
                ) : (
                  <span>Aceita blocos colados direto do navegador, separados por TAB ou por pipe (|).</span>
                )}
              </div>
              <button
                type="submit"
                disabled={importingPaste || !supabaseConfigured}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#1B3B2B] px-5 py-2 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-50"
              >
                {importingPaste ? <Loader2 className="size-4 animate-spin" /> : <Database className="size-4" />}
                Processar e Salvar no Supabase
              </button>
            </div>
          </form>
        </section>

        {/* Formulário opcional de pedido de teste */}
        {showTestForm ? (
          <form
            onSubmit={handleCreateTestOrder}
            className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#1B3B2B]">Criar pedido pago de teste no Supabase</h2>
                <p className="text-xs text-[#1B3B2B]/60">
                  Útil para testar a linha do tempo em /rastreio, /meu-pedido e o disparo real no Resend.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTestForm(false)}
                className="text-xs font-bold text-[#1B3B2B]/60 underline"
              >
                Cancelar
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1B3B2B]/60">Nome</label>
                <input
                  type="text"
                  required
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1B3B2B]/60">E-mail destino</label>
                <input
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1B3B2B]/60">Telefone / Valor</label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="text"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="11999998888"
                    className="h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={testAmount}
                    onChange={(e) => setTestAmount(e.target.value)}
                    className="h-10 w-24 rounded-lg border border-[#1B3B2B]/12 px-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1B3B2B]/60">Simular pago há (horas)</label>
                <select
                  value={testHoursAgo}
                  onChange={(e) => setTestHoursAgo(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 text-sm"
                >
                  <option value="0">Agora (Aguardando postagem)</option>
                  <option value="2">2 horas atrás (Postado)</option>
                  <option value="52">2 dias atrás (Em trânsito)</option>
                  <option value="175">7 dias atrás (Atualização 5d)</option>
                  <option value="315">13 dias atrás (Saiu p/ entrega)</option>
                  <option value="340">14 dias atrás (Entregue)</option>
                </select>
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1B3B2B]">
                  <input
                    type="checkbox"
                    checked={testSendEmail}
                    onChange={(e) => setTestSendEmail(e.target.checked)}
                    className="size-4 accent-[#C9A86A]"
                  />
                  Enviar e-mail de confirmação
                </label>
                <button
                  type="submit"
                  disabled={creatingTest || !supabaseConfigured}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 text-xs font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
                >
                  {creatingTest ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Criar pedido teste
                </button>
              </div>
            </div>
          </form>
        ) : null}

        {/* Barra de busca e filtros */}
        <section className="flex flex-col gap-3 rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#1B3B2B]/60"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome, e-mail, telefone, external_order_id ou código de rastreio..."
              className="h-11 w-full rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] pl-9 pr-3 text-sm text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="admin-status-filter" className="text-xs font-bold text-[#1B3B2B]/60">
              Filtrar:
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-11 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 text-sm font-medium text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none"
            >
              <option value="all">Todos os pedidos</option>
              <option value="sem_email">Sem e-mail enviado</option>
              <option value="email_error">Com erro de e-mail</option>
              {STATUS_ENVIO_VALUES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Lista completa de pedidos do Supabase */}
        <section className="space-y-4">
          {loading && orders.length === 0 ? (
            <div className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-10 text-center text-sm text-[#1B3B2B]/60">
              <Loader2 className="mx-auto mb-2 size-5 animate-spin text-[#C9A86A]" />
              Carregando pedidos do Supabase...
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-10 text-center">
              <Package className="mx-auto size-9 text-[#1B3B2B]/45" />
              <h2 className="mt-3 text-base font-extrabold text-[#1B3B2B]">Nenhum pedido encontrado</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-[#1B3B2B]/60">
                Cole os pedidos pagos da Sync Pay acima ou clique em{" "}
                <strong>Importar 8 pedidos iniciais (Seed)</strong> para popular sua base no Supabase agora.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSeedInitialOrders()}
                  disabled={seedingInitial || !supabaseConfigured}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-sm font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-50"
                >
                  <Sparkles className="size-4" />
                  Importar 8 pedidos iniciais (Seed)
                </button>
              </div>
            </div>
          ) : (
            orders.map((order) => {
              const rowBusy = busyRow[order.id];
              const sentByEtapa = new Map<EmailEtapa, EmailLogRow>();
              const errorLogs = order.email_logs.filter((l) => l.status === "erro");
              for (const log of order.email_logs) {
                if (log.status === "enviado") {
                  sentByEtapa.set(log.etapa, log);
                }
              }

              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-xs"
                >
                  {/* Cabeçalho da linha */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 py-3.5 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-base font-extrabold text-[#1B3B2B]">
                        {order.external_order_id}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          order.status_pagamento === "Pago"
                            ? "border-[#C9A86A]/25 bg-[#C9A86A]/16 text-[#C9A86A]"
                            : "border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] text-[#1B3B2B]"
                        }`}
                      >
                        {order.status_pagamento}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                          order.tracking.statusEnvio,
                        )}`}
                      >
                        {order.tracking.statusEnvio}
                        {order.tracking.isManualOverride ? " · Manual" : " · Auto"}
                      </span>
                      {!order.hasSentAny && order.status_pagamento === "Pago" ? (
                        <span className="inline-flex items-center rounded-full border border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] px-2.5 py-0.5 text-[11px] font-bold text-[#1B3B2B]">
                          Sem e-mail enviado
                        </span>
                      ) : null}
                      {order.hasEmailError ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#C9A86A]/25 bg-[#C9A86A]/16 px-2.5 py-0.5 text-[11px] font-extrabold text-[#C9A86A]">
                          <AlertTriangle className="size-3" />
                          ERRO
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-extrabold tabular-nums text-[#C9A86A] sm:text-sm">
                        {brl(order.amount)}
                      </span>
                      <span className="tabular-nums text-[#1B3B2B]/60">
                        {order.data_pagamento
                          ? `Pago em ${formatDateTimeBrasilia(order.data_pagamento)}`
                          : `Atualizado em ${formatDateTimeBrasilia(order.updated_at)}`}
                      </span>
                      <a
                        href={`/rastreio?codigo=${encodeURIComponent(order.codigo_rastreio)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#C9A86A] hover:underline"
                      >
                        Ver /rastreio
                        <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>

                  {/* Corpo em 3 colunas */}
                  <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 lg:grid-cols-12">
                    {/* Coluna 1: Dados do Cliente */}
                    <div className="space-y-2.5 lg:col-span-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">Cliente</p>
                      <p className="text-sm font-bold text-[#1B3B2B]">{order.cliente_nome}</p>
                      {editingEmailId === order.id ? (
                        <div className="space-y-1.5">
                          <input
                            type="email"
                            value={emailDrafts[order.id] ?? ""}
                            onChange={(e) =>
                              setEmailDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder="cliente@email.com"
                            aria-label={`E-mail do cliente para ${order.external_order_id}`}
                            className="h-9 w-full rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 text-xs text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={Boolean(rowBusy)}
                              onClick={() => void handleSaveClienteEmail(order)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#C9A86A] px-2.5 text-[11px] font-bold text-[#1B3B2B] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
                            >
                              {rowBusy === "email_edit" ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <Save className="size-3" />
                              )}
                              Salvar e-mail
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEmailId(null);
                                setEmailDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: order.cliente_email || "",
                                }));
                              }}
                              className="min-h-[32px] rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 text-[11px] font-bold text-[#1B3B2B]/70 hover:bg-[#FBF9F5]"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p
                            className={`break-all text-xs ${
                              order.cliente_email ? "text-[#1B3B2B]/70" : "font-bold text-[#C9A86A]"
                            }`}
                          >
                            {order.cliente_email || "Sem e-mail"}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailDrafts((prev) => ({
                                ...prev,
                                [order.id]: order.cliente_email || "",
                              }));
                              setEditingEmailId(order.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#1B3B2B]/12 bg-[#FBF9F5] px-1.5 py-0.5 text-[10px] font-bold text-[#1B3B2B]/60 hover:border-[#C9A86A] hover:text-[#C9A86A]"
                          >
                            <Pencil className="size-2.5" />
                            {order.cliente_email ? "Editar" : "Informar e-mail"}
                          </button>
                        </div>
                      )}
                      {order.cliente_telefone ? (
                        <p className="inline-flex items-center gap-1.5 text-xs text-[#1B3B2B]/70">
                          <Phone className="size-3 text-[#1B3B2B]/60" />
                          {formatPhoneBR(order.cliente_telefone)}
                        </p>
                      ) : null}
                      <div className="pt-2">
                        <a
                          href={`/meu-pedido?codigo=${encodeURIComponent(order.external_order_id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#1B3B2B]/60 underline-offset-2 hover:text-[#C9A86A] hover:underline"
                        >
                          Abrir em /meu-pedido
                          <ExternalLink className="size-3" />
                        </a>
                      </div>
                    </div>

                    {/* Coluna 2: Código de Rastreio + Status de Envio */}
                    <div className="space-y-4 lg:col-span-4">
                      {/* Código real dos Correios */}
                      <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">
                            <Truck className="size-3.5 text-[#C9A86A]" />
                            Rastreio atual
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              order.codigo_rastreio_real
                                ? "bg-[#C9A86A]/16 text-[#C9A86A]"
                                : "bg-[#1B3B2B]/[0.04] text-[#1B3B2B]/70"
                            }`}
                          >
                            {order.codigo_rastreio_real ? "REAL CORREIOS" : "INTERNO"}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-sm font-extrabold tracking-wider text-[#1B3B2B]">
                          {order.codigo_rastreio}
                        </p>
                        <div className="mt-2.5 flex flex-col gap-2">
                          <input
                            type="text"
                            value={codeDrafts[order.id] ?? ""}
                            onChange={(e) =>
                              setCodeDrafts((prev) => ({ ...prev, [order.id]: e.target.value.toUpperCase() }))
                            }
                            placeholder="Colar código real Correios (ex.: AA123456789BR)"
                            aria-label={`Código real dos Correios para ${order.external_order_id}`}
                            className="h-10 w-full rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 font-mono text-xs font-semibold uppercase text-[#1B3B2B] placeholder:font-sans placeholder:normal-case placeholder:text-[#1B3B2B]/45 focus:border-[#C9A86A] focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={Boolean(rowBusy)}
                              onClick={() => void handleSaveAndSendPosted(order)}
                              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#C9A86A] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
                            >
                              {rowBusy === "postar" ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Send className="size-3.5" />
                              )}
                              Salvar Código e Enviar Postagem
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(rowBusy)}
                              onClick={() => void handleSaveTrackingCode(order)}
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 py-1.5 text-xs font-bold text-[#1B3B2B] hover:bg-[#FBF9F5] disabled:opacity-60"
                            >
                              {rowBusy === "save_code" ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Save className="size-3.5" />
                              )}
                              Só salvar
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Atualização manual de status */}
                      <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3.5">
                        <label
                          htmlFor={`status-${order.id}`}
                          className="block text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60"
                        >
                          Status do envio
                        </label>
                        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                          <select
                            id={`status-${order.id}`}
                            value={statusDrafts[order.id] ?? "auto"}
                            onChange={(e) =>
                              setStatusDrafts((prev) => ({
                                ...prev,
                                [order.id]: e.target.value as StatusEnvio | "auto",
                              }))
                            }
                            className="h-10 flex-1 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 text-xs font-semibold text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none"
                          >
                            <option value="auto">Automático (pelo tempo)</option>
                            {STATUS_ENVIO_VALUES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={Boolean(rowBusy)}
                            onClick={() => void handleUpdateStatus(order)}
                            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1B3B2B] px-3.5 text-xs font-bold text-[#FBF9F5] hover:bg-[#1B3B2B] disabled:opacity-60"
                          >
                            {rowBusy === "status" ? <Loader2 className="size-3.5 animate-spin" /> : null}
                            Atualizar Status
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Coluna 3: Status dos E-mails (email_logs) + Envio Manual */}
                    <div className="space-y-3 lg:col-span-5">
                      <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60">
                            <Mail className="size-3.5 text-[#C9A86A]" />
                            Status dos E-mails (Resend / Supabase)
                          </span>
                          {order.nextDueEtapa ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B3B2B]">
                              <Clock className="size-3" />
                              Pendente: {EMAIL_ETAPA_LABELS[order.nextDueEtapa]}
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-[#C9A86A]">Em dia</span>
                          )}
                        </div>

                        {/* Checklist das 5 etapas */}
                        <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                          {EMAIL_ETAPA_VALUES.map((etapa) => {
                            const sentLog = sentByEtapa.get(etapa);
                            return (
                              <div
                                key={etapa}
                                className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                                  sentLog
                                    ? "border-[#C9A86A]/25 bg-[#C9A86A]/16 text-[#C9A86A]"
                                    : "border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B]/60"
                                }`}
                              >
                                <div className="flex items-center gap-1 font-bold">
                                  {sentLog ? (
                                    <CheckCircle2 className="size-3 shrink-0 text-[#C9A86A]" />
                                  ) : (
                                    <Clock className="size-3 shrink-0 text-[#1B3B2B]/45" />
                                  )}
                                  <span className="truncate">{EMAIL_ETAPA_LABELS[etapa]}</span>
                                </div>
                                <p className="mt-0.5 truncate text-[10px] opacity-80">
                                  {sentLog ? formatDateTimeBrasilia(sentLog.enviado_em) : "Não enviado"}
                                </p>
                              </div>
                            );
                          })}
                        </div>

                        {/* Erros de envio recentes */}
                        {errorLogs.length > 0 ? (
                          <div className="mt-2.5 rounded-lg border border-[#C9A86A]/25 bg-[#C9A86A]/16 px-3 py-2 text-[11px] text-[#C9A86A]">
                            <p className="font-extrabold">
                              Último erro ({EMAIL_ETAPA_LABELS[errorLogs[errorLogs.length - 1]!.etapa]}):
                            </p>
                            <p className="mt-0.5 break-words">
                              {errorLogs[errorLogs.length - 1]!.erro_detalhe || "Erro ao enviar pelo Resend"}
                            </p>
                          </div>
                        ) : null}

                        {/* Disparo manual de qualquer etapa */}
                        <div className="mt-3 border-t border-[#1B3B2B]/12 pt-3">
                          <label
                            htmlFor={`etapa-${order.id}`}
                            className="block text-[11px] font-bold uppercase tracking-wide text-[#1B3B2B]/60"
                          >
                            Enviar E-mail Manual
                          </label>
                          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                            <select
                              id={`etapa-${order.id}`}
                              value={etapaDrafts[order.id] ?? "postado_1h"}
                              onChange={(e) =>
                                setEtapaDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value as EmailEtapa | "atual",
                                }))
                              }
                              className="h-10 flex-1 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 text-xs font-semibold text-[#1B3B2B] focus:border-[#C9A86A] focus:outline-none"
                            >
                              {ETAPA_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={Boolean(rowBusy)}
                              onClick={() =>
                                void handleManualEmail(order, etapaDrafts[order.id] ?? "postado_1h")
                              }
                              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#C9A86A] bg-[#FBF9F5] px-3.5 text-xs font-bold text-[#C9A86A] transition-colors hover:bg-[#1B3B2B]/5 disabled:opacity-60"
                            >
                              {rowBusy?.startsWith("email_") ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Mail className="size-3.5" />
                              )}
                              Enviar E-mail Manual
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
