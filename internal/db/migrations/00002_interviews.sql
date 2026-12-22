-- +goose Up
-- Cada candidatura passa a ter várias entrevistas, em vez de uma data e um link.
CREATE TABLE interviews (
    id             TEXT PRIMARY KEY,
    application_id TEXT NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    title          TEXT NOT NULL DEFAULT '', -- por exemplo "Conversa com RH"
    at             TEXT NOT NULL,
    url            TEXT,
    notes          TEXT NOT NULL DEFAULT '',
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
CREATE INDEX interviews_application_at_idx ON interviews (application_id, at);

-- Leva a data e o link que já existiam. A expressão gera um UUID v4.
INSERT INTO interviews (id, application_id, at, url)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-a' ||
             substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
       id, next_interview_at, interview_url
FROM applications
WHERE next_interview_at IS NOT NULL;

-- Link sem data não tem como virar entrevista, então vai para as observações.
UPDATE applications
SET notes = trim(notes || char(10) || 'Link da entrevista: ' || interview_url, char(10))
WHERE next_interview_at IS NULL AND interview_url IS NOT NULL;

ALTER TABLE applications DROP COLUMN next_interview_at;
ALTER TABLE applications DROP COLUMN interview_url;

-- +goose Down
ALTER TABLE applications ADD COLUMN interview_url TEXT;
ALTER TABLE applications ADD COLUMN next_interview_at TEXT;
UPDATE applications SET (next_interview_at, interview_url) =
    (SELECT at, url FROM interviews WHERE application_id = applications.id ORDER BY at DESC LIMIT 1);
DROP TABLE interviews;
