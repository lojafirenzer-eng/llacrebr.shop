-- =====================================================================
-- Lacrê (lacre.shop) — Schema Supabase para Pedidos, Rastreio e E-mails
-- Execute este script no SQL Editor do seu projeto Supabase.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Tabela de pedidos
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  external_order_id text unique not null,
  cliente_nome text not null,
  cliente_email text not null,
  cliente_telefone text,
  amount numeric(10, 2) not null default 0,
  status_pagamento text not null default 'Pendente'
    check (status_pagamento in ('Pago', 'Pendente')),
  data_pagamento timestamptz,
  codigo_rastreio text not null,
  codigo_rastreio_real boolean not null default false,
  status_envio text not null default 'Aguardando postagem'
    check (
      status_envio in (
        'Pagamento confirmado',
        'Aguardando postagem',
        'Objeto postado no centro logístico',
        'Em trânsito',
        'Saiu para entrega',
        'Entregue'
      )
    ),
  status_manual boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 2. Tabela de logs de e-mails enviados via Resend
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  etapa text not null
    check (
      etapa in (
        'confirmacao',
        'postado_1h',
        'em_transito',
        'atualizacao_5d',
        'entregue'
      )
    ),
  email_destino text not null,
  resend_id text,
  status text not null
    check (status in ('enviado', 'erro')),
  erro_detalhe text,
  enviado_em timestamptz not null default now()
);

-- Índices para consultas rápidas em /rastreio, /meu-pedido e /admin
create index if not exists idx_pedidos_cliente_email on public.pedidos (lower(cliente_email));
create index if not exists idx_pedidos_codigo_rastreio on public.pedidos (upper(codigo_rastreio));
create index if not exists idx_pedidos_status_pagamento on public.pedidos (status_pagamento);
create index if not exists idx_pedidos_data_pagamento on public.pedidos (data_pagamento desc);
create index if not exists idx_email_logs_pedido_id on public.email_logs (pedido_id);
create index if not exists idx_email_logs_pedido_etapa on public.email_logs (pedido_id, etapa, status);
create index if not exists idx_email_logs_resend_id on public.email_logs (resend_id) where resend_id is not null;

-- Trigger para atualizar updated_at automaticamente
create or replace function public.set_pedidos_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_pedidos_updated_at on public.pedidos;
create trigger trg_pedidos_updated_at
before update on public.pedidos
for each row
execute function public.set_pedidos_updated_at();

-- Segurança: ativa RLS (o backend acessa com SUPABASE_SERVICE_ROLE_KEY e o público não consulta direto)
alter table public.pedidos enable row level security;
alter table public.email_logs enable row level security;

-- =====================================================================
-- Carga inicial idempotente (8 pedidos pagos — horário de Brasília -03:00)
-- =====================================================================
insert into public.pedidos (
  external_order_id,
  cliente_nome,
  cliente_email,
  cliente_telefone,
  amount,
  status_pagamento,
  data_pagamento,
  codigo_rastreio,
  codigo_rastreio_real,
  status_envio
)
values
  ('CRCSEED001', 'ALESSANDRA MACHADO BRUM', 'alessandrambrum@yahoo.com.br', '31991370233', 71.78, 'Pago', '2026-12-19 09:00:00-03', 'CR84129530BR', false, 'Aguardando postagem'),
  ('CRCSEED002', 'JANE PEREIRA BARBOSA', 'janepereirab46@gmail.com', '55119512658', 35.89, 'Pago', '2026-12-19 06:21:00-03', 'CR59301842BR', false, 'Aguardando postagem'),
  ('CRCSEED003', 'ANA CAROLINA DE PAIVA MARTINS', 'anapaiva450@gmail.com', '34999300522', 35.89, 'Pago', '2026-12-18 17:41:00-03', 'CR71642095BR', false, 'Aguardando postagem'),
  ('CRCSEED004', 'ROSELENE PEREIRA LEITE', 'roselenep@hotmail.com', '21991038614', 35.89, 'Pago', '2026-12-17 23:25:00-03', 'CR62854913BR', false, 'Aguardando postagem'),
  ('CRCSEED005', 'MARIA ANTONIA MOURA DOS SANTOS', 'maria-antonia.m@hotmail.com', '27996530585', 35.89, 'Pago', '2026-12-17 21:58:00-03', 'CR43907261BR', false, 'Aguardando postagem'),
  ('CRCSEED006', 'LILIANE BAZZO NOGUEIRA SOARES', 'lilikarip@hotmail.com', '18981346474', 152.53, 'Pago', '2026-12-17 19:24:00-03', 'CR90518374BR', false, 'Aguardando postagem'),
  ('CRCSEED007', 'Yasmim Rocha Carozo', 'yasmimrochacarozo@gmail.com', '82993125795', 99.14, 'Pago', '2026-12-17 19:17:00-03', 'CR37482619BR', false, 'Aguardando postagem'),
  ('CRCSEED008', 'ROSANA CAVALHEIRO', 'rosanaca19@gmail.com', '11996868753', 64.60, 'Pago', '2026-12-17 18:08:00-03', 'CR51296480BR', false, 'Aguardando postagem')
on conflict (external_order_id) do nothing;
