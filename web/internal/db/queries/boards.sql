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

-- name: MaxColumnPosition :one
SELECT COALESCE(MAX(position), 0)::double precision FROM board_columns WHERE board_id = $1;

-- Só devolve a coluna se ela pertence a um quadro do usuário.
-- name: GetColumnForUser :one
SELECT c.* FROM board_columns c
JOIN boards b ON b.id = c.board_id
WHERE c.id = $1 AND b.user_id = $2;

-- name: UpdateColumn :one
UPDATE board_columns SET name = $2, color = $3, position = $4
WHERE id = $1
RETURNING *;

-- name: CountApplicationsInColumn :one
SELECT count(*) FROM applications WHERE column_id = $1;

-- name: DeleteColumn :exec
DELETE FROM board_columns WHERE id = $1;
