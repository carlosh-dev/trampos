-- name: ListResumes :many
SELECT r.*, (SELECT count(*) FROM applications a WHERE a.resume_id = r.id) AS applications
FROM resumes r
ORDER BY r.created_at DESC;

-- name: GetResume :one
SELECT * FROM resumes WHERE id = ?;

-- name: CreateResume :one
INSERT INTO resumes (id, name, file_name, size)
VALUES (?, ?, ?, ?)
RETURNING *;

-- name: CreateResumeFile :exec
INSERT INTO resume_files (resume_id, content) VALUES (?, ?);

-- name: GetResumeFile :one
SELECT content FROM resume_files WHERE resume_id = ?;

-- name: RenameResume :one
UPDATE resumes SET name = ? WHERE id = ?
RETURNING *;

-- name: DeleteResume :execrows
DELETE FROM resumes WHERE id = ?;
