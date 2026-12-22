-- +goose Up
-- Uma linha só, com as preferências do app.
CREATE TABLE settings (
    id             INTEGER PRIMARY KEY CHECK (id = 1),
    interview_lead INTEGER NOT NULL DEFAULT 60 CHECK (interview_lead >= 0) -- minutos; 0 desliga o aviso
) STRICT;
INSERT INTO settings (id) VALUES (1);

-- +goose Down
DROP TABLE settings;
