-- name: GetInterviewLead :one
SELECT interview_lead FROM settings;

-- name: SetInterviewLead :exec
UPDATE settings SET interview_lead = ?;
