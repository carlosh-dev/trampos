-- name: ListInterviewsByBoard :many
SELECT i.*
FROM interviews i
JOIN applications a ON a.id = i.application_id
JOIN board_columns c ON c.id = a.column_id
WHERE c.board_id = ?
ORDER BY i.at;

-- name: ListInterviewsByApplication :many
SELECT * FROM interviews WHERE application_id = ? ORDER BY at;

-- name: GetInterview :one
SELECT * FROM interviews WHERE id = ?;

-- name: CreateInterview :one
INSERT INTO interviews (id, application_id, title, at, url, notes)
VALUES (?, ?, ?, ?, ?, ?)
RETURNING *;

-- name: UpdateInterview :one
UPDATE interviews SET title = ?, at = ?, url = ?, notes = ?
WHERE id = ?
RETURNING *;

-- name: DeleteInterview :execrows
DELETE FROM interviews WHERE id = ?;
