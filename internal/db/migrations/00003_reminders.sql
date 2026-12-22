-- +goose Up
CREATE TABLE reminders (
    id             TEXT PRIMARY KEY,
    application_id TEXT REFERENCES applications (id) ON DELETE CASCADE, -- opcional
    text           TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 200),
    at             TEXT NOT NULL,
    done_at        TEXT,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
CREATE INDEX reminders_at_idx ON reminders (at);
CREATE INDEX reminders_application_idx ON reminders (application_id);

-- +goose Down
DROP TABLE reminders;
