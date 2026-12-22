-- name: CreateBoard :one
INSERT INTO boards (id, name)
VALUES (?, ?)
RETURNING *;

-- name: GetBoard :one
SELECT * FROM boards ORDER BY created_at LIMIT 1;

-- name: CreateColumn :one
INSERT INTO board_columns (id, board_id, name, color, position)
VALUES (?, ?, ?, ?, ?)
RETURNING *;

-- name: ListColumns :many
SELECT * FROM board_columns WHERE board_id = ? ORDER BY position;

-- name: MaxColumnPosition :one
SELECT CAST(COALESCE(MAX(position), 0) AS REAL) FROM board_columns WHERE board_id = ?;

-- name: GetColumn :one
SELECT * FROM board_columns WHERE id = ?;

-- name: UpdateColumn :one
UPDATE board_columns SET name = ?, color = ?, position = ?
WHERE id = ?
RETURNING *;

-- name: CountApplicationsInColumn :one
SELECT count(*) FROM applications WHERE column_id = ?;

-- name: DeleteColumn :exec
DELETE FROM board_columns WHERE id = ?;
