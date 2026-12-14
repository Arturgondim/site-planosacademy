-- Agentes de IA do site: base de conhecimento (RAG), conversas e leads.
-- Acesso só pelo servidor (chave secreta): RLS ligado e nenhuma política.

create extension if not exists vector with schema extensions;
create extension if not exists pg_cron;

create table public.kb_chunks (
  id uuid primary key default gen_random_uuid(),
  hash text unique not null,
  collection text not null check (collection in ('atendimento', 'comercial')),
  source text not null,
  content text not null,
  embedding extensions.vector(1536) not null,
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key,
  channel text not null,
  page text,
  created_at timestamptz not null default now()
);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'model')),
  text text not null,
  intent text,
  agent text,
  chunk_ids uuid[],
  verdict text,
  attempts int,
  models text[],
  tokens_in int,
  tokens_out int,
  latency_ms int,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id);

create table public.leads (
  id bigint generated always as identity primary key,
  conversation_id uuid references public.conversations (id) on delete set null,
  nome text,
  empresa text,
  lideres text,
  consent_text text not null,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index leads_conversation_idx on public.leads (conversation_id);

alter table public.kb_chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;

create function public.match_kb_chunks(query_embedding extensions.vector(1536), collections text[], match_count int)
returns table (id uuid, collection text, source text, content text, similarity float)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.collection, c.source, c.content,
         1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.kb_chunks c
  where c.collection = any (collections)
  order by c.embedding operator(extensions.<=>) query_embedding
  limit match_count;
$$;

revoke execute on function public.match_kb_chunks(extensions.vector, text[], int) from public, anon, authenticated;

select cron.schedule(
  'purge-agentes',
  '0 6 * * *',
  $$
    delete from public.conversations where created_at < now() - interval '180 days';
    delete from public.leads where created_at < now() - interval '12 months';
  $$
);
