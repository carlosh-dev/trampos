-- name: ListReminders :many
SELECT * FROM reminders ORDER BY at;

-- name: GetReminder :one
SELECT * FROM reminders WHERE id = ?;

-- name: CreateReminder :one
INSERT INTO reminders (id, application_id, text, at)
VALUES (?, ?, ?, ?)
RETURNING *;

-- name: UpdateReminder :one
UPDATE reminders SET application_id = ?, text = ?, at = ?, done_at = ?
WHERE id = ?
RETURNING *;

-- name: DeleteReminder :execrows
DELETE FROM reminders WHERE id = ?;

-- name: ListPendingReminders :many
SELECT r.id, r.text, r.at, a.company
FROM reminders r
LEFT JOIN applications a ON a.id = r.application_id
WHERE r.done_at IS NULL AND r.at > sqlc.arg(after)
ORDER BY r.at;

-- name: ListUpcomingInterviews :many
SELECT i.id, i.title, i.at, a.company, a.role
FROM interviews i
JOIN applications a ON a.id = i.application_id
WHERE i.at > sqlc.arg(after)
ORDER BY i.at;
