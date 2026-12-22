-- name: ListApplicationsByBoard :many
SELECT a.*
FROM applications a
JOIN board_columns c ON c.id = a.column_id
WHERE c.board_id = ?
ORDER BY c.position, a.position;

-- name: MaxApplicationPosition :one
SELECT CAST(COALESCE(MAX(position), 0) AS REAL) FROM applications WHERE column_id = ?;

-- name: CreateApplication :one
INSERT INTO applications (
    id, column_id, position, company, role, job_url,
    requirements, notes, source, work_model, favorite, applied_at, resume_id
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
RETURNING *;

-- name: GetApplication :one
SELECT * FROM applications WHERE id = ?;

-- name: UpdateApplication :one
UPDATE applications SET
    column_id = ?, position = ?, company = ?, role = ?, job_url = ?,
    requirements = ?, notes = ?,
    source = ?, work_model = ?, favorite = ?, applied_at = ?, resume_id = ?,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = ?
RETURNING *;

-- name: TouchApplication :exec
UPDATE applications SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?;

-- name: DeleteApplication :execrows
DELETE FROM applications WHERE id = ?;
