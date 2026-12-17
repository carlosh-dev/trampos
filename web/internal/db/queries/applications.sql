-- name: ListApplicationsByBoard :many
SELECT a.*
FROM applications a
JOIN board_columns c ON c.id = a.column_id
WHERE c.board_id = $1 AND a.user_id = $2
ORDER BY c.position, a.position;

-- name: MaxApplicationPosition :one
SELECT COALESCE(MAX(position), 0)::double precision FROM applications WHERE column_id = $1;

-- name: CreateApplication :one
INSERT INTO applications (
    user_id, column_id, position, company, role, job_url, interview_url,
    next_interview_at, requirements, notes, source, work_model, favorite, applied_at
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
RETURNING *;

-- name: GetApplicationForUser :one
SELECT * FROM applications WHERE id = $1 AND user_id = $2;

-- name: UpdateApplication :one
UPDATE applications SET
    column_id = $2, position = $3, company = $4, role = $5, job_url = $6,
    interview_url = $7, next_interview_at = $8, requirements = $9, notes = $10,
    source = $11, work_model = $12, favorite = $13, applied_at = $14, updated_at = now()
WHERE id = $1
RETURNING *;

-- name: DeleteApplication :execrows
DELETE FROM applications WHERE id = $1 AND user_id = $2;
