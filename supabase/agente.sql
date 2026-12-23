-- =====================================================================
-- Lacrê — Camila (assistente virtual): base de conhecimento viva e histórico de conversas
-- Execute no SQL Editor do Supabase. Pode rodar mais de uma vez sem duplicar nada.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Base de conhecimento da Camila
create table if not exists public.agente_kb (
  id uuid primary key default gen_random_uuid(),
  categoria text not null default 'geral',
  desejo_primitivo text not null default '',
  pergunta_cliente text not null,
  resposta_camila text not null,
  ativo boolean not null default true,
  usos integer not null default 0,
  created_at timestamptz not null default now()
);

-- Evita a mesma pergunta duas vezes (usado pela carga inicial das conversas).
create unique index if not exists uq_agente_kb_pergunta on public.agente_kb (lower(pergunta_cliente));
create index if not exists idx_agente_kb_ativo on public.agente_kb (ativo);

-- 2. Histórico de todas as conversas reais do chat
create table if not exists public.chat_conversas (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  pagina_atual text,
  gatilho_ativo text,
  mensagem_cliente text not null,
  resposta_camila text not null,
  kb_id_usado uuid references public.agente_kb(id) on delete set null,
  score_confianca numeric(5, 2) not null default 0 check (score_confianca between 0 and 100),
  revisado boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_conversas_created on public.chat_conversas (created_at desc);
create index if not exists idx_chat_conversas_revisao on public.chat_conversas (revisado, score_confianca);
create index if not exists idx_chat_conversas_session on public.chat_conversas (session_id);

-- 3. Soma +1 em "usos" sem risco de perder contagem quando duas pessoas usam ao mesmo tempo
create or replace function public.agente_kb_incrementar_uso(kb uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.agente_kb set usos = usos + 1 where id = kb;
$$;

revoke all on function public.agente_kb_incrementar_uso(uuid) from public, anon, authenticated;
grant execute on function public.agente_kb_incrementar_uso(uuid) to service_role;

-- 4. Segurança: só o servidor (SUPABASE_SERVICE_ROLE_KEY) lê e grava; o público não acessa direto
alter table public.agente_kb enable row level security;
alter table public.chat_conversas enable row level security;

-- =====================================================================
-- v2: ações de pedido e aba "Conversas & IA" (pode rodar de novo sem problema)
-- =====================================================================
alter table public.agente_kb add column if not exists acao_sugerida text;
alter table public.agente_kb add column if not exists origem text not null default 'seed_1000';
alter table public.agente_kb drop constraint if exists agente_kb_origem_check;
alter table public.agente_kb add constraint agente_kb_origem_check check (origem in ('seed_1000', 'aprovada_admin'));
create index if not exists idx_agente_kb_origem on public.agente_kb (origem);
create index if not exists idx_agente_kb_categoria on public.agente_kb (categoria);

alter table public.chat_conversas add column if not exists acao_exibida text;
alter table public.chat_conversas add column if not exists virou_conversa_ativa boolean not null default true;
alter table public.chat_conversas add column if not exists entrou_na_kb boolean not null default false;
create index if not exists idx_chat_conversas_kb on public.chat_conversas (entrou_na_kb);
