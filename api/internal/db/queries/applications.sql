-- name: ListApplicationsByBoard :many
SELECT a.*
FROM applications a
JOIN board_columns c ON c.id = a.column_id
WHERE c.board_id = $1 AND a.user_id = $2
ORDER BY c.position, a.position;
