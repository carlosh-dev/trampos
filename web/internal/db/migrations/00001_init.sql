-- +goose Up
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email         citext NOT NULL UNIQUE,
    name          text NOT NULL DEFAULT '',
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Cada usuário tem um quadro. A tabela existe separada para permitir vários quadros no futuro.
CREATE TABLE boards (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name       text NOT NULL DEFAULT 'Minhas candidaturas',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boards_user_id_idx ON boards (user_id);

-- Colunas personalizáveis do Kanban. position define a ordem da esquerda para a direita.
CREATE TABLE board_columns (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id   uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
    name       text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    color      text NOT NULL DEFAULT '#8B8B93' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
    position   double precision NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX board_columns_board_position_idx ON board_columns (board_id, position);

CREATE TABLE applications (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    column_id         uuid NOT NULL REFERENCES board_columns (id) ON DELETE RESTRICT,
    -- position como double permite inserir entre dois cards sem renumerar a coluna (arrastar e soltar).
    position          double precision NOT NULL,
    company           text NOT NULL CHECK (char_length(company) BETWEEN 1 AND 120),
    role              text NOT NULL CHECK (char_length(role) BETWEEN 1 AND 120),
    job_url           text,
    interview_url     text,
    next_interview_at timestamptz,
    requirements      text[] NOT NULL DEFAULT '{}',
    notes             text NOT NULL DEFAULT '',
    source            text NOT NULL DEFAULT '',
    work_model        text NOT NULL DEFAULT '' CHECK (work_model IN ('', 'remoto', 'hibrido', 'presencial')),
    favorite          boolean NOT NULL DEFAULT false,
    applied_at        date,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX applications_column_position_idx ON applications (column_id, position);
CREATE INDEX applications_user_interview_idx ON applications (user_id, next_interview_at)
    WHERE next_interview_at IS NOT NULL;

-- +goose Down
DROP TABLE applications;
DROP TABLE board_columns;
DROP TABLE boards;
DROP TABLE users;
