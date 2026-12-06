-- =============================================================================
-- V3: busca de transações sem diferenciar acentos ("saude" encontra "Saúde").
-- unaccent é uma extensão "trusted" (PG 13+): o dono do banco pode criá-la.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS unaccent;
