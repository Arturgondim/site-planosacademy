-- Tempo gasto em cada etapa do turno (orquestrador, busca, especialista, guardiao), em milissegundos.
-- Turnos que falham passam a ser gravados com verdict 'falha'.
alter table public.messages add column timings jsonb;
