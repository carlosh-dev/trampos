-- name: CreateBoard :one
INSERT INTO boards (user_id, name)
VALUES ($1, $2)
RETURNING *;

-- name: GetBoardByUser :one
SELECT * FROM boards WHERE user_id = $1 ORDER BY created_at LIMIT 1;

-- name: CreateColumn :one
INSERT INTO board_columns (board_id, name, color, position)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListColumns :many
SELECT * FROM board_columns WHERE board_id = $1 ORDER BY position;
