-- +goose Up
-- Banco local (SQLite). Datas ficam em texto ISO 8601, sempre em UTC, e ids são UUIDs em texto.

-- O app tem um quadro. A tabela existe separada para permitir vários quadros no futuro.
CREATE TABLE boards (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL DEFAULT 'Minhas candidaturas',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- Colunas personalizáveis do Kanban. position define a ordem da esquerda para a direita.
CREATE TABLE board_columns (
    id         TEXT PRIMARY KEY,
    board_id   TEXT NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
    name       TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
    color      TEXT NOT NULL DEFAULT '#8B8B93',
    position   REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
CREATE INDEX board_columns_board_position_idx ON board_columns (board_id, position);

-- Currículos. O conteúdo fica em resume_files, para as listas não carregarem os arquivos.
CREATE TABLE resumes (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    file_name  TEXT NOT NULL,
    size       INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE TABLE resume_files (
    resume_id TEXT PRIMARY KEY REFERENCES resumes (id) ON DELETE CASCADE,
    content   BLOB NOT NULL
) STRICT;

CREATE TABLE applications (
    id                TEXT PRIMARY KEY,
    column_id         TEXT NOT NULL REFERENCES board_columns (id) ON DELETE RESTRICT,
    -- position decimal permite inserir entre dois cards sem renumerar a coluna (arrastar e soltar).
    position          REAL NOT NULL,
    company           TEXT NOT NULL CHECK (length(company) BETWEEN 1 AND 120),
    role              TEXT NOT NULL CHECK (length(role) BETWEEN 1 AND 120),
    job_url           TEXT,
    interview_url     TEXT,
    next_interview_at TEXT,
    requirements      TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(requirements)), -- lista em JSON
    notes             TEXT NOT NULL DEFAULT '',
    source            TEXT NOT NULL DEFAULT '',
    work_model        TEXT NOT NULL DEFAULT '' CHECK (work_model IN ('', 'remoto', 'hibrido', 'presencial')),
    favorite          INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
    applied_at        TEXT, -- AAAA-MM-DD
    -- Currículo enviado nesta candidatura.
    resume_id         TEXT REFERENCES resumes (id) ON DELETE SET NULL,
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
CREATE INDEX applications_column_position_idx ON applications (column_id, position);
CREATE INDEX applications_resume_idx ON applications (resume_id);

-- +goose Down
DROP TABLE applications;
DROP TABLE resume_files;
DROP TABLE resumes;
DROP TABLE board_columns;
DROP TABLE boards;
