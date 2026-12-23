import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Zap,
} from "lucide-react";
import type { LiberPayDiagnosticEntry } from "@/lib/liberpay";
import type { PaymentGatewaysStatus } from "@/lib/payment-config";
import type {
  AttributedOrderRecord,
  RecoveryCampaign,
  RecoveryDashboardSummary,
  RecoverySettings,
} from "@/lib/recovery/types";

export const Route = createFileRoute("/admin/recuperacao")({
  head: () => ({
    meta: [
      { title: "Painel de Recuperação & Exit Intent | Lacrê" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: RecoveryAdminPage,
});

type AuthMode = "loading" | "env_configured" | "setup_required" | "password_configured";
type TabKey = "overview" | "campaigns" | "settings" | "gateways";

interface DashboardResponse {
  campaigns: RecoveryCampaign[];
  settings: RecoverySettings;
  maxSafeDiscountPct: number;
  summary: RecoveryDashboardSummary;
  recentOrders: AttributedOrderRecord[];
  recentEventsCount: number;
  activeTokensCount: number;
  paymentGateways?: PaymentGatewaysStatus;
  liberpayDiagnostics?: LiberPayDiagnosticEntry[];
}

function brl(value: number): string {
  return (
    "R$ " +
    Number(value || 0)
      .toFixed(2)
      .replace(".", ",")
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  );
}

function pctText(value: number): string {
  return `${Number(value || 0).toFixed(1).replace(".", ",")}%`;
}

const TRIGGER_LABELS: Record<string, string> = {
  exit_intent: "Saída da página (desktop/mobile)",
  indecision_40s: "Indecisão por tempo sem adicionar",
  product_abandon: "Visualizou produto e tentou sair",
  cart_abandon: "Carrinho com item + saída",
  cart_return: "Retorno ao carrinho abandonado",
  single_pack_cart: "Carrinho com 1 pacote (250 g)",
  last_chance_return: "Retorno sem concluir compra",
  returning_next_day: "Retorno em outro dia sem compra",
};

function RecoveryAdminPage() {
  // Admin Bearer token is held strictly in React state (never localStorage or sessionStorage).
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("loading");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<TabKey>("overview");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCampaign, setDraftCampaign] = useState<RecoveryCampaign | null>(null);
  const [draftSettings, setDraftSettings] = useState<RecoverySettings | null>(null);

  useEffect(() => {
    void fetch("/api/admin/recovery/auth")
      .then((r) => r.json())
      .then((res) => {
        if (res?.mode) setAuthMode(res.mode as AuthMode);
        else setAuthMode("password_configured");
      })
      .catch(() => setAuthMode("password_configured"));
  }, []);

  const fetchDashboard = useCallback(async (token: string) => {
    setLoadingData(true);
    setSaveError("");
    try {
      const res = await fetch("/api/admin/recovery/dashboard", {
        headers: { authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAuthToken(null);
        setData(null);
        return;
      }
      const payload = (await res.json()) as DashboardResponse;
      setData(payload);
      setDraftSettings(payload.settings);
    } catch {
      setSaveError("Não foi possível carregar os dados do painel.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      void fetchDashboard(authToken);
    }
  }, [authToken, fetchDashboard]);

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
      const res = await fetch("/api/admin/recovery/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.token) {
        setAuthError(body.error || "Não foi possível autenticar.");
        return;
      }
      setAuthToken(String(body.token));
      setPassword("");
      setConfirmPassword("");
      if (body.mode) setAuthMode(body.mode as AuthMode);
    } catch {
      setAuthError("Erro de conexão ao validar acesso.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    if (authToken) {
      await fetch("/api/admin/recovery/auth", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action: "logout" }),
      }).catch(() => {});
    }
    setAuthToken(null);
    setData(null);
    setEditingId(null);
    setDraftCampaign(null);
  }

  async function patchDashboard(body: unknown, okMsg: string) {
    if (!authToken) return;
    setSaveError("");
    setSaveMessage("");
    try {
      const res = await fetch("/api/admin/recovery/dashboard", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        setAuthToken(null);
        return;
      }
      const next = (await res.json()) as DashboardResponse & { error?: string };
      if (!res.ok) {
        setSaveError(next.error || "Não foi possível salvar as alterações.");
        return;
      }
      setData(next);
      setDraftSettings(next.settings);
      setSaveMessage(okMsg);
      window.setTimeout(() => setSaveMessage(""), 3500);
    } catch {
      setSaveError("Falha de comunicação ao salvar.");
    }
  }

  async function toggleCampaign(c: RecoveryCampaign) {
    await patchDashboard(
      { type: "campaign", id: c.id, patch: { enabled: !c.enabled } },
      `Ciclo 0${c.cycleNumber} ${!c.enabled ? "ativado" : "desativado"}.`,
    );
  }

  async function saveCampaignDraft(e: FormEvent) {
    e.preventDefault();
    if (!draftCampaign) return;
    await patchDashboard(
      {
        type: "campaign",
        id: draftCampaign.id,
        patch: {
          enabled: draftCampaign.enabled,
          discountPct: Number(draftCampaign.discountPct),
          headline: draftCampaign.headline,
          subheadline: draftCampaign.subheadline,
          body: draftCampaign.body,
          ctaLabel: draftCampaign.ctaLabel,
          dismissLabel: draftCampaign.dismissLabel,
          badgeText: draftCampaign.badgeText,
          ttlMinutes: Number(draftCampaign.ttlMinutes),
          maxPerVisitorPerDay: Number(draftCampaign.maxPerVisitorPerDay),
          delaySeconds: Number(draftCampaign.delaySeconds),
        },
      },
      `Ciclo 0${draftCampaign.cycleNumber} atualizado.`,
    );
    setEditingId(null);
    setDraftCampaign(null);
  }

  async function saveSettingsDraft(e: FormEvent) {
    e.preventDefault();
    if (!draftSettings) return;
    await patchDashboard(
      {
        type: "settings",
        patch: {
          unitCostBrl: Number(draftSettings.unitCostBrl),
          minMarginPct: Number(draftSettings.minMarginPct),
          maxDiscountPct: Number(draftSettings.maxDiscountPct),
          controlGroupPct: Number(draftSettings.controlGroupPct),
          sessionMaxOffers: Number(draftSettings.sessionMaxOffers),
          minCooldownSeconds: Number(draftSettings.minCooldownSeconds),
          enableMobileTriggers: Boolean(draftSettings.enableMobileTriggers),
        },
      },
      "Regras de margem e proteções salvas.",
    );
  }

  if (!authToken) {
    const isSetup = authMode === "setup_required";
    return (
      <div className="min-h-screen bg-[#FBF9F5] px-4 py-12 text-[#1B3B2B]">
        <div className="mx-auto max-w-md">
          <a
            href="/"
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B3B2B]/70 hover:text-[#1B3B2B]"
          >
            <ArrowLeft className="size-4" /> Voltar para a loja Lacrê
          </a>

          <div className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#C9A86A]/16 text-[#C9A86A]">
                <Lock className="size-5" />
              </span>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Lacrê · Recuperação de Vendas</h1>
                <p className="text-xs text-[#1B3B2B]/70">
                  {authMode === "loading"
                    ? "Verificando acesso..."
                    : isSetup
                      ? "Primeiro acesso — defina a senha do painel"
                      : "Área restrita ao administrador"}
                </p>
              </div>
            </div>

            {authMode !== "loading" && (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {isSetup && (
                  <p className="rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3 text-xs leading-relaxed text-[#1B3B2B]/80">
                    Crie a senha de administrador abaixo (armazenada com hash seguro no servidor) ou configure{" "}
                    <code className="font-mono font-semibold">RECOVERY_ADMIN_PASSCODE</code> em Settings → Secrets.
                  </p>
                )}

                <div>
                  <label htmlFor="adm-pass" className="mb-1.5 block text-xs font-semibold text-[#1B3B2B]/80">
                    {isSetup ? "Nova senha de administrador (mín. 8 caracteres)" : "Senha de administrador"}
                  </label>
                  <input
                    id="adm-pass"
                    type="password"
                    required
                    minLength={isSetup ? 8 : 1}
                    autoComplete={isSetup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 text-sm focus:border-[#C9A86A] focus:outline-none"
                    placeholder="••••••••"
                  />
                </div>

                {isSetup && (
                  <div>
                    <label htmlFor="adm-pass-2" className="mb-1.5 block text-xs font-semibold text-[#1B3B2B]/80">
                      Confirmar senha
                    </label>
                    <input
                      id="adm-pass-2"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 text-sm focus:border-[#C9A86A] focus:outline-none"
                      placeholder="Repita a senha"
                    />
                  </div>
                )}

                {authError && (
                  <p role="alert" className="rounded-lg bg-[#C9A86A]/16 px-3 py-2 text-xs font-semibold text-[#C9A86A]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="h-11 w-full rounded-lg bg-[#1B3B2B] text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
                >
                  {authSubmitting
                    ? "Validando..."
                    : isSetup
                      ? "Criar senha e abrir painel"
                      : "Entrar no painel"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const chartData = (summary?.byCycle ?? []).map((c) => ({
    ciclo: `C0${c.cycleNumber}`,
    nome: c.name,
    impressoes: c.impressions,
    aceites: c.acceptances,
    receita: c.recoveredRevenueBrl,
  }));

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1B3B2B]">
      <header className="sticky top-0 z-20 border-b border-[#1B3B2B]/12 bg-[#FBF9F5]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/logo-lacre.png" alt="Lacrê" className="h-7 w-auto" />
            <div className="border-l border-[#1B3B2B]/12 pl-3">
              <h1 className="text-sm font-bold leading-tight sm:text-base">Smart Exit &amp; Recovery</h1>
              <p className="text-xs text-[#1B3B2B]/70">8 Ciclos · Desconto Servidor · Grupo de Controle</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/admin"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-3 text-xs font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
            >
              Pedidos &amp; Rastreio
            </a>
            <a
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 text-xs font-semibold text-[#1B3B2B]/80 hover:bg-[#1B3B2B]/5"
            >
              <ArrowLeft className="size-3.5" /> Loja
            </a>
            <button
              type="button"
              onClick={() => void fetchDashboard(authToken)}
              disabled={loadingData}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 text-xs font-semibold text-[#1B3B2B]/80 hover:bg-[#1B3B2B]/5 disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${loadingData ? "animate-spin" : ""}`} /> Atualizar
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3 text-xs font-semibold text-[#C9A86A] hover:bg-[#C9A86A]/16"
            >
              <LogOut className="size-3.5" /> Sair
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 px-4 sm:px-6" aria-label="Seções do painel">
          {[
            { key: "overview" as const, label: "Visão Geral & Métricas", icon: BarChart3 },
            { key: "campaigns" as const, label: "8 Campanhas de Saída", icon: Zap },
            { key: "settings" as const, label: "Margem & Proteções", icon: ShieldCheck },
            { key: "gateways" as const, label: "Pagamentos", icon: CreditCard },
          ].map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "border-[#C9A86A] text-[#C9A86A]"
                    : "border-transparent text-[#1B3B2B]/70 hover:text-[#1B3B2B]"
                }`}
              >
                <Icon className="size-4" />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {saveMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-[#C9A86A]/25 bg-[#1B3B2B]/[0.05] px-4 py-2.5 text-sm font-semibold text-[#C9A86A]">
            <CheckCircle2 className="size-4" /> {saveMessage}
          </div>
        )}
        {saveError && (
          <div className="rounded-xl border border-[#C9A86A]/25 bg-[#C9A86A]/16 px-4 py-2.5 text-sm font-semibold text-[#C9A86A]">
            {saveError}
          </div>
        )}
        {data?.paymentGateways && !data.paymentGateways.providers.liberpay.configured && tab !== "gateways" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9A86A]/25 bg-[#C9A86A]/16 px-4 py-3 text-xs text-[#C9A86A]">
            <div>
              <p className="font-bold">Credenciais da LiberPay pendentes</p>
              <p className="mt-0.5 leading-relaxed">
                Configure LIBERPAY_CLIENT_ID e LIBERPAY_CLIENT_SECRET em Settings → Secrets para gerar cobranças Pix.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab("gateways")}
              className="shrink-0 rounded-lg border border-[#C9A86A] bg-[#FBF9F5] px-3 py-1.5 text-xs font-bold text-[#C9A86A] hover:bg-[#C9A86A]/16"
            >
              Ver configuração LiberPay
            </button>
          </div>
        )}

        {!data && loadingData && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5" />
            ))}
          </div>
        )}

        {data && summary && tab === "overview" && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicadores principais">
              <KpiCard
                label="Taxa de Aceitação"
                value={pctText(summary.acceptanceRatePct)}
                sub={`${summary.totalAcceptances} aceitas de ${summary.totalImpressions} exibidas`}
              />
              <KpiCard
                label="Conversão Recuperada"
                value={`${summary.paidOrders} pedidos`}
                sub={`${pctText(summary.recoveredConversionPct)} sobre impressões · ${brl(summary.recoveredRevenueBrl)}`}
              />
              <KpiCard
                label="Ticket Médio Recuperado"
                value={brl(summary.recoveredAovBrl)}
                sub={`Desconto médio: ${brl(summary.avgDiscountBrl)}`}
              />
              <KpiCard
                label="Lucro Incremental"
                value={brl(summary.incrementalProfitBrl)}
                sub={`Descontos concedidos: ${brl(summary.totalDiscountBrl)}`}
                accent={summary.incrementalProfitBrl >= 0 ? "positive" : "negative"}
              />
            </section>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Funil operacional">
              <MiniStat label="Saídas detectadas" value={String(summary.totalExitIntents)} />
              <MiniStat label="Checkouts iniciados (recuperação)" value={String(summary.checkoutsStarted)} />
              <MiniStat label="Abandono pós-checkout" value={pctText(summary.postCheckoutAbandonmentPct)} />
              <MiniStat label="Tokens ativos válidos" value={String(data.activeTokensCount)} />
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold">Desempenho por Ciclo (C01 – C08)</h2>
                    <p className="text-xs text-[#1B3B2B]/70">Receita recuperada (R$) e ofertas aceitas por campanha</p>
                  </div>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(27, 59, 43, 0.12)" />
                      <XAxis dataKey="ciclo" tick={{ fontSize: 12, fill: "rgba(27, 59, 43, 0.65)" }} />
                      <YAxis tick={{ fontSize: 12, fill: "rgba(27, 59, 43, 0.65)" }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          borderColor: "rgba(27, 59, 43, 0.14)",
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="receita" name="Receita (R$)" fill="#C9A86A" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="aceites" name="Ofertas aceitas" fill="#1B3B2B" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5">
                <div className="mb-3 flex items-center gap-2">
                  <TrendingUp className="size-4 text-[#C9A86A]" />
                  <h2 className="text-sm font-bold">Grupo de Controle ({data.settings.controlGroupPct}%)</h2>
                </div>
                <p className="mb-4 text-xs leading-relaxed text-[#1B3B2B]/70">
                  Compara visitantes expostos às campanhas contra o grupo de controle (sem pop-up) para medir compras
                  que aconteceriam mesmo sem desconto.
                </p>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between border-b border-[#1B3B2B]/12 pb-2">
                    <dt className="text-[#1B3B2B]/70">Conversão (Expostos)</dt>
                    <dd className="font-bold tabular-nums">
                      {pctText(summary.controlComparison.treatmentConversionPct)} ({summary.controlComparison.treatmentPaidOrders}/
                      {summary.controlComparison.treatmentVisitors})
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-[#1B3B2B]/12 pb-2">
                    <dt className="text-[#1B3B2B]/70">Conversão (Controle)</dt>
                    <dd className="font-bold tabular-nums">
                      {pctText(summary.controlComparison.controlConversionPct)} ({summary.controlComparison.controlPaidOrders}/
                      {summary.controlComparison.controlVisitors})
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-[#1B3B2B]/12 pb-2">
                    <dt className="text-[#1B3B2B]/70">Ganho incremental (Lift)</dt>
                    <dd className="font-bold tabular-nums text-[#C9A86A]">
                      {summary.controlComparison.incrementalLiftPct >= 0 ? "+" : ""}
                      {pctText(summary.controlComparison.incrementalLiftPct)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#1B3B2B]/70">Comprariam sem desconto (est.)</dt>
                    <dd className="font-bold tabular-nums">
                      {pctText(summary.controlComparison.estimatedBaselineOrdersPct)}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5]">
              <div className="border-b border-[#1B3B2B]/12 px-5 py-3.5">
                <h2 className="text-sm font-bold">Comparativo Detalhado dos 8 Ciclos</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#1B3B2B]/12 bg-[#FBF9F5] text-[11px] font-semibold uppercase tracking-wide text-[#1B3B2B]/70">
                    <tr>
                      <th className="px-4 py-3">Ciclo</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Desc.</th>
                      <th className="px-3 py-3 text-right">Exibidas</th>
                      <th className="px-3 py-3 text-right">Aceitas</th>
                      <th className="px-3 py-3 text-right">Taxa Aceite</th>
                      <th className="px-3 py-3 text-right">Checkouts</th>
                      <th className="px-3 py-3 text-right">Pagos</th>
                      <th className="px-3 py-3 text-right">Receita</th>
                      <th className="px-4 py-3 text-right">Lucro Incr.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1B3B2B]/12 tabular-nums">
                    {summary.byCycle.map((row) => (
                      <tr key={row.campaignId} className="hover:bg-[#1B3B2B]/5">
                        <td className="px-4 py-3 font-semibold">
                          <span className="mr-1.5 text-[#C9A86A]">0{row.cycleNumber}</span>
                          {row.name}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                              row.enabled
                                ? "bg-[#1B3B2B]/[0.05] text-[#C9A86A]"
                                : "bg-[#1B3B2B]/[0.04] text-[#1B3B2B]/60"
                            }`}
                          >
                            {row.enabled ? "Ativo" : "Pausado"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-semibold">{row.discountPct}%</td>
                        <td className="px-3 py-3 text-right">{row.impressions}</td>
                        <td className="px-3 py-3 text-right">{row.acceptances}</td>
                        <td className="px-3 py-3 text-right">{pctText(row.acceptanceRatePct)}</td>
                        <td className="px-3 py-3 text-right">{row.checkoutsStarted}</td>
                        <td className="px-3 py-3 text-right font-bold">{row.paidOrders}</td>
                        <td className="px-3 py-3 text-right font-semibold">{brl(row.recoveredRevenueBrl)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#C9A86A]">
                          {brl(row.incrementalProfitBrl)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {data && tab === "campaigns" && (
          <section className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-2">
              {data.campaigns.map((c) => {
                const metrics = data.summary.byCycle.find((m) => m.campaignId === c.id);
                const isEditing = editingId === c.id;
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border bg-[#FBF9F5] p-4 transition-colors ${
                      isEditing ? "border-[#C9A86A]" : "border-[#1B3B2B]/12"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#C9A86A]/16 px-2 py-0.5 text-[11px] font-bold text-[#C9A86A]">
                            CICLO 0{c.cycleNumber}
                          </span>
                          <h3 className="text-sm font-bold">{c.name}</h3>
                          <span className="text-xs font-bold tabular-nums text-[#C9A86A]">
                            {c.discountPct}% OFF
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#1B3B2B]/70">
                          Gatilho: {TRIGGER_LABELS[c.trigger] || c.trigger} · Validade: {c.ttlMinutes} min · Limite:{" "}
                          {c.maxPerVisitorPerDay}x/dia
                        </p>
                        <p className="mt-1.5 text-xs italic text-[#1B3B2B]/80">“{c.headline}”</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleCampaign(c)}
                          className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                            c.enabled
                              ? "bg-[#1B3B2B]/[0.05] text-[#C9A86A] hover:bg-[#1B3B2B]/[0.05]"
                              : "bg-[#1B3B2B]/[0.04] text-[#1B3B2B]/70 hover:bg-[#1B3B2B]/10"
                          }`}
                        >
                          {c.enabled ? "Ativo" : "Pausado"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(c.id);
                            setDraftCampaign({ ...c });
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1B3B2B]/12 px-3 text-xs font-semibold hover:bg-[#1B3B2B]/5"
                        >
                          <SlidersHorizontal className="size-3.5" /> Editar
                        </button>
                      </div>
                    </div>

                    {metrics && (
                      <div className="mt-3 flex flex-wrap gap-4 border-t border-[#1B3B2B]/12 pt-2.5 text-[11px] tabular-nums text-[#1B3B2B]/70">
                        <span>Exibidas: <strong>{metrics.impressions}</strong></span>
                        <span>Aceitas: <strong>{metrics.acceptances}</strong> ({pctText(metrics.acceptanceRatePct)})</span>
                        <span>Pagos: <strong>{metrics.paidOrders}</strong></span>
                        <span>Receita: <strong>{brl(metrics.recoveredRevenueBrl)}</strong></span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="lg:sticky lg:top-28 lg:self-start">
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5">
                {draftCampaign ? (
                  <form onSubmit={saveCampaignDraft} className="space-y-3.5">
                    <div className="flex items-center justify-between border-b border-[#1B3B2B]/12 pb-2.5">
                      <h2 className="text-sm font-bold">Editar Ciclo 0{draftCampaign.cycleNumber}</h2>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setDraftCampaign(null);
                        }}
                        className="text-xs font-semibold text-[#1B3B2B]/70 hover:text-[#1B3B2B]"
                      >
                        Fechar
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs font-semibold">
                        Desconto (%)
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={data.settings.maxDiscountPct}
                          value={draftCampaign.discountPct}
                          onChange={(e) =>
                            setDraftCampaign({ ...draftCampaign, discountPct: Number(e.target.value) })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm tabular-nums"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Validade (min)
                        <input
                          type="number"
                          min={5}
                          max={1440}
                          value={draftCampaign.ttlMinutes}
                          onChange={(e) =>
                            setDraftCampaign({ ...draftCampaign, ttlMinutes: Number(e.target.value) })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm tabular-nums"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs font-semibold">
                        Limite / visitante / dia
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={draftCampaign.maxPerVisitorPerDay}
                          onChange={(e) =>
                            setDraftCampaign({ ...draftCampaign, maxPerVisitorPerDay: Number(e.target.value) })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm tabular-nums"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Atraso gatilho (seg)
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={draftCampaign.delaySeconds}
                          onChange={(e) =>
                            setDraftCampaign({ ...draftCampaign, delaySeconds: Number(e.target.value) })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm tabular-nums"
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-semibold">
                      Título da oferta
                      <input
                        type="text"
                        required
                        maxLength={200}
                        value={draftCampaign.headline}
                        onChange={(e) => setDraftCampaign({ ...draftCampaign, headline: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm"
                      />
                    </label>

                    <label className="block text-xs font-semibold">
                      Subtítulo
                      <input
                        type="text"
                        required
                        maxLength={200}
                        value={draftCampaign.subheadline}
                        onChange={(e) => setDraftCampaign({ ...draftCampaign, subheadline: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm"
                      />
                    </label>

                    <label className="block text-xs font-semibold">
                      Descrição
                      <textarea
                        rows={3}
                        required
                        maxLength={320}
                        value={draftCampaign.body}
                        onChange={(e) => setDraftCampaign({ ...draftCampaign, body: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-[#1B3B2B]/12 p-2.5 text-sm"
                      />
                    </label>

                    <label className="block text-xs font-semibold">
                      Texto do botão (CTA)
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={draftCampaign.ctaLabel}
                        onChange={(e) => setDraftCampaign({ ...draftCampaign, ctaLabel: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-[#1B3B2B]/12 px-2.5 text-sm"
                      />
                    </label>

                    <p className="text-[11px] text-[#1B3B2B]/70">
                      Teto seguro calculado pela margem atual: <strong>{data.maxSafeDiscountPct}% OFF</strong>.
                    </p>

                    <button
                      type="submit"
                      className="h-10 w-full rounded-lg bg-[#1B3B2B] text-sm font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                    >
                      Salvar campanha
                    </button>
                  </form>
                ) : (
                  <div className="py-6 text-center text-xs text-[#1B3B2B]/70">
                    Selecione <strong>Editar</strong> em qualquer um dos 8 ciclos para alterar mensagem, CTA, percentual
                    de desconto, validade ou frequência.
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {data && draftSettings && tab === "settings" && (
          <section className="max-w-2xl rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6">
            <h2 className="text-base font-bold">Limites de Margem, Frequência e Grupo de Controle</h2>
            <p className="mt-1 text-xs text-[#1B3B2B]/70">
              Toda oferta emitida pelo servidor passa por estas proteções antes de gerar o token promocional.
            </p>

            <div className="mt-4 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3.5 text-xs">
              Desconto máximo permitido agora sem romper a margem mínima:{" "}
              <strong className="tabular-nums text-[#C9A86A]">{data.maxSafeDiscountPct}% OFF</strong> por pacote de
              250 g (R$ 35,89).
            </div>

            <form onSubmit={saveSettingsDraft} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                Custo unitário por pacote 250 g (R$)
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={200}
                  value={draftSettings.unitCostBrl}
                  onChange={(e) => setDraftSettings({ ...draftSettings, unitCostBrl: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm tabular-nums"
                />
              </label>

              <label className="block text-xs font-semibold">
                Margem bruta mínima (%)
                <input
                  type="number"
                  step="1"
                  min={5}
                  max={85}
                  value={draftSettings.minMarginPct}
                  onChange={(e) => setDraftSettings({ ...draftSettings, minMarginPct: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm tabular-nums"
                />
              </label>

              <label className="block text-xs font-semibold">
                Teto máximo de desconto (%)
                <input
                  type="number"
                  step="1"
                  min={1}
                  max={50}
                  value={draftSettings.maxDiscountPct}
                  onChange={(e) => setDraftSettings({ ...draftSettings, maxDiscountPct: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm tabular-nums"
                />
              </label>

              <label className="block text-xs font-semibold">
                Grupo de controle sem pop-up (%)
                <input
                  type="number"
                  step="1"
                  min={0}
                  max={50}
                  value={draftSettings.controlGroupPct}
                  onChange={(e) => setDraftSettings({ ...draftSettings, controlGroupPct: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm tabular-nums"
                />
              </label>

              <label className="block text-xs font-semibold">
                Máx. ofertas por sessão
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={draftSettings.sessionMaxOffers}
                  onChange={(e) => setDraftSettings({ ...draftSettings, sessionMaxOffers: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm tabular-nums"
                />
              </label>

              <label className="block text-xs font-semibold">
                Intervalo mínimo entre ofertas (seg)
                <input
                  type="number"
                  min={10}
                  max={600}
                  value={draftSettings.minCooldownSeconds}
                  onChange={(e) => setDraftSettings({ ...draftSettings, minCooldownSeconds: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#1B3B2B]/12 px-3 text-sm tabular-nums"
                />
              </label>

              <label className="flex items-center gap-2.5 text-xs font-semibold sm:col-span-2">
                <input
                  type="checkbox"
                  checked={draftSettings.enableMobileTriggers}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, enableMobileTriggers: e.target.checked })
                  }
                  className="size-4 accent-[#C9A86A]"
                />
                Ativar gatilhos seguros no mobile (sem bloquear gestos ou botão voltar)
              </label>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#1B3B2B] px-6 text-sm font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                >
                  Salvar configurações
                </button>
              </div>
            </form>
          </section>
        )}

        {data && tab === "gateways" && data.paymentGateways && (
          <section className="space-y-6">
            <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold">Gateway de Pagamento (somente LiberPay)</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">
                    As demais gateways (vtxpag, VizzionPay, SyncPay e HideFy) foram desativadas para evitar
                    conflitos de variáveis antigas. Todo o checkout Pix usa exclusivamente a LiberPay.
                  </p>
                </div>

                <div className="rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-3.5 py-2 text-xs">
                  <span className="text-[#1B3B2B]/70">Ativo no checkout (Pix): </span>
                  <strong className="text-[#1B3B2B]">
                    {data.paymentGateways.activeProvider === "liberpay"
                      ? "LiberPay"
                      : "LiberPay pendente (configure LIBERPAY_CLIENT_ID e LIBERPAY_CLIENT_SECRET)"}
                  </strong>
                </div>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {/* LiberPay */}
                <div
                  className={`rounded-xl border p-5 ${
                    data.paymentGateways.activeProvider === "liberpay"
                      ? "border-[#C9A86A] bg-[#FBF9F5]"
                      : "border-[#1B3B2B]/12 bg-[#FBF9F5]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">LiberPay</h3>
                      <p className="mt-0.5 text-xs text-[#1B3B2B]/70">
                        API v1 (api.liberpay.pro) · Pix via OAuth2 Bearer e webhook verificado
                      </p>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                        data.paymentGateways.providers.liberpay.configured
                          ? "bg-[#1B3B2B]/[0.05] text-[#C9A86A]"
                          : "bg-[#1B3B2B]/[0.04] text-[#1B3B2B]/60"
                      }`}
                    >
                      {data.paymentGateways.providers.liberpay.configured
                        ? "Ativa nos Secrets"
                        : "Pendente nos Secrets"}
                    </span>
                  </div>

                  <dl className="mt-4 space-y-1.5 text-xs text-[#1B3B2B]/80">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#1B3B2B]/60">Métodos</dt>
                      <dd className="font-semibold">Pix</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#1B3B2B]/60">Endpoint API</dt>
                      <dd className="font-mono text-[11px] font-semibold">
                        {data.paymentGateways.providers.liberpay.apiBaseUrl ?? "https://api.liberpay.pro"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#1B3B2B]/60">Segredo do Webhook</dt>
                      <dd className="font-semibold">
                        {data.paymentGateways.providers.liberpay.webhookSecretConfigured
                          ? "Configurado (HMAC + consulta API)"
                          : "Consulta autoritativa na API"}
                      </dd>
                    </div>
                    {data.paymentGateways.providers.liberpay.proxyConfigured && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#1B3B2B]/60">Relay IP fixo</dt>
                        <dd className="font-semibold">Ativo (LIBERPAY_PROXY_URL)</dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Legacy disabled notice */}
                <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#1B3B2B]/70">Demais gateways desativadas</h3>
                      <p className="mt-0.5 text-xs text-[#1B3B2B]/60">
                        vtxpag, VizzionPay, SyncPay e HideFy estão desativadas para novas cobranças e seus webhooks retornam 410.
                      </p>
                    </div>
                    <span className="rounded bg-[#1B3B2B]/[0.04] px-2 py-0.5 text-[11px] font-semibold text-[#1B3B2B]/60">
                      Desativadas
                    </span>
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-[#1B3B2B]/70">
                    Mesmo que variáveis antigas como <code className="font-mono">PAYMENT_PROVIDER=vtxpag</code> ou{" "}
                    <code className="font-mono">FLUXA_API_KEY</code> continuem salvas na hospedagem, elas são ignoradas
                    automaticamente. O histórico de pedidos anteriores é preservado.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 py-3 text-xs text-[#1B3B2B]/80">
                <strong>Webhook LiberPay (cadastre no painel da LiberPay):</strong>{" "}
                <code className="font-mono text-[11px]">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/api/public/liberpay-webhook`
                    : "/api/public/liberpay-webhook"}
                </code>{" "}
                <span className="text-[#1B3B2B]/60">(eventos: payment.created, payment.paid, payment.cancelled, payment.failed)</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6">
              <h3 className="text-sm font-bold">Onde cadastrar as chaves da LiberPay (somente no servidor)</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">
                Por segurança, chaves de API nunca são digitadas nem exibidas no navegador. Cadastre ou atualize as
                variáveis abaixo em <strong>Settings → Secrets</strong> (ou nas variáveis de ambiente da hospedagem):
              </p>
              <div className="mt-4 rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 text-xs">
                <p className="font-bold text-[#1B3B2B]">LiberPay</p>
                <ul className="mt-2 space-y-1 font-mono text-[11px] text-[#1B3B2B]/80">
                  <li>LIBERPAY_CLIENT_ID</li>
                  <li>LIBERPAY_CLIENT_SECRET</li>
                  <li className="text-[#1B3B2B]/60">LIBERPAY_WEBHOOK_SECRET (recomendado — validação HMAC-SHA256)</li>
                  <li className="text-[#1B3B2B]/60">LIBERPAY_PROXY_URL / LIBERPAY_PROXY_SECRET (opcional — relay de IP fixo)</li>
                </ul>
              </div>
            </div>

            {data.liberpayDiagnostics && data.liberpayDiagnostics.length > 0 && (
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6">
                <h3 className="text-sm font-bold">Histórico técnico recente da API LiberPay (sem dados sensíveis)</h3>
                <p className="mt-1 text-xs text-[#1B3B2B]/70">
                  Mostra HTTP status, etapa e retorno sanitizado da LiberPay/adquirente para diagnosticar cobranças Failed sem expor credenciais ou dados pessoais.
                </p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1B3B2B]/12 text-[11px] uppercase text-[#1B3B2B]/60">
                        <th className="py-2 pr-3">Pedido</th>
                        <th className="py-2 pr-3">Etapa</th>
                        <th className="py-2 pr-3">HTTP</th>
                        <th className="py-2 pr-3">Status API</th>
                        <th className="py-2 pr-3">Valor</th>
                        <th className="py-2">Detalhe técnico</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1B3B2B]/12">
                      {data.liberpayDiagnostics.slice(0, 10).map((entry, idx) => (
                        <tr key={`${entry.orderCode}-${entry.timestamp}-${idx}`}>
                          <td className="py-2 pr-3 font-mono text-[11px] font-semibold">{entry.orderCode}</td>
                          <td className="py-2 pr-3 font-mono text-[11px]">{entry.stage}</td>
                          <td className="py-2 pr-3 font-mono text-[11px]">{entry.httpStatus || "—"}</td>
                          <td className="py-2 pr-3 font-mono text-[11px]">{entry.rawStatus || "—"}</td>
                          <td className="py-2 pr-3">{brl(entry.amount)}</td>
                          <td className="py-2 text-[#1B3B2B]/80">
                            {entry.acquirerMessage || entry.errorMessage || (entry.stage === "created" ? "Pix EMV gerado" : "Sem mensagem detalhada")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function KpiCard(props: { label: string; value: string; sub: string; accent?: "positive" | "negative" }) {
  const valueTone =
    props.accent === "positive"
      ? "text-[#C9A86A]"
      : props.accent === "negative"
        ? "text-[#C9A86A]"
        : "text-[#1B3B2B]";
  return (
    <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5">
      <p className="text-xs font-semibold text-[#1B3B2B]/70">{props.label}</p>
      <p className={`mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight ${valueTone}`}>{props.value}</p>
      <p className="mt-1 text-xs text-[#1B3B2B]/60">{props.sub}</p>
    </div>
  );
}

function MiniStat(props: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 py-3">
      <span className="text-xs font-medium text-[#1B3B2B]/70">{props.label}</span>
      <span className="text-sm font-bold tabular-nums">{props.value}</span>
    </div>
  );
}
