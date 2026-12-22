package httpapi

import (
	"encoding/json"
	"math"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/carlosh-dev/trampos/internal/db/store"
)

// ---- Respostas ----

type applicationResponse struct {
	ID              string   `json:"id"`
	ColumnID        string   `json:"columnId"`
	Position        float64  `json:"position"`
	Company         string   `json:"company"`
	Role            string   `json:"role"`
	JobURL          *string  `json:"jobUrl"`
	InterviewURL    *string  `json:"interviewUrl"`
	NextInterviewAt *string  `json:"nextInterviewAt"`
	Requirements    []string `json:"requirements"`
	Notes           string   `json:"notes"`
	Source          string   `json:"source"`
	WorkModel       string   `json:"workModel"`
	Favorite        bool     `json:"favorite"`
	AppliedAt       *string  `json:"appliedAt"` // AAAA-MM-DD
	ResumeID        *string  `json:"resumeId"`
	CreatedAt       string   `json:"createdAt"`
	UpdatedAt       string   `json:"updatedAt"`
}

func toApplication(a store.Application) applicationResponse {
	reqs := []string{}
	_ = json.Unmarshal([]byte(a.Requirements), &reqs) // o banco garante JSON válido
	return applicationResponse{
		ID: a.ID, ColumnID: a.ColumnID, Position: a.Position,
		Company: a.Company, Role: a.Role, JobURL: a.JobUrl, InterviewURL: a.InterviewUrl,
		NextInterviewAt: a.NextInterviewAt, Requirements: reqs, Notes: a.Notes,
		Source: a.Source, WorkModel: a.WorkModel, Favorite: a.Favorite, AppliedAt: a.AppliedAt, ResumeID: a.ResumeID,
		CreatedAt: a.CreatedAt, UpdatedAt: a.UpdatedAt,
	}
}

type columnResponse struct {
	ID           string                `json:"id"`
	Name         string                `json:"name"`
	Color        string                `json:"color"`
	Position     float64               `json:"position"`
	Applications []applicationResponse `json:"applications"`
}

func toColumn(c store.BoardColumn) columnResponse {
	return columnResponse{ID: c.ID, Name: c.Name, Color: c.Color, Position: c.Position, Applications: []applicationResponse{}}
}

// ---- Entradas ----
// Em PATCH, campo ausente mantém o valor atual; string vazia limpa os campos opcionais.

var hexColor = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)

var workModels = map[string]bool{"": true, "remoto": true, "hibrido": true, "presencial": true}

type columnInput struct {
	Name     *string  `json:"name"`
	Color    *string  `json:"color"`
	Position *float64 `json:"position"`
}

func (in *columnInput) apply(c *store.BoardColumn) map[string]string {
	errs := map[string]string{}
	if in.Name != nil {
		c.Name = strings.TrimSpace(*in.Name)
		if n := utf8.RuneCountInString(c.Name); n < 1 || n > 60 {
			errs["name"] = "O nome da coluna precisa ter de 1 a 60 caracteres."
		}
	}
	if in.Color != nil {
		c.Color = strings.ToUpper(*in.Color)
		if !hexColor.MatchString(c.Color) {
			errs["color"] = "Use uma cor no formato #RRGGBB."
		}
	}
	if in.Position != nil {
		if !finite(*in.Position) {
			errs["position"] = "Posição inválida."
		}
		c.Position = *in.Position
	}
	return errs
}

type applicationInput struct {
	ColumnID        *string   `json:"columnId"`
	Position        *float64  `json:"position"`
	Company         *string   `json:"company"`
	Role            *string   `json:"role"`
	JobURL          *string   `json:"jobUrl"`
	InterviewURL    *string   `json:"interviewUrl"`
	NextInterviewAt *string   `json:"nextInterviewAt"` // RFC 3339, ou "" para limpar
	Requirements    *[]string `json:"requirements"`
	Notes           *string   `json:"notes"`
	Source          *string   `json:"source"`
	WorkModel       *string   `json:"workModel"`
	Favorite        *bool     `json:"favorite"`
	AppliedAt       *string   `json:"appliedAt"` // AAAA-MM-DD, ou "" para limpar
	ResumeID        *string   `json:"resumeId"`  // "" para desvincular
}

// apply valida a entrada e copia os campos presentes para a. columnID é
// devolvido separado porque a coluna precisa ser conferida no banco.
func (in *applicationInput) apply(a *store.Application) (columnID *string, errs map[string]string) {
	errs = map[string]string{}

	if in.ColumnID != nil {
		id, err := uuid.Parse(*in.ColumnID)
		if err != nil {
			errs["columnId"] = "Coluna inválida."
		} else {
			v := id.String()
			columnID = &v
		}
	}
	if in.Position != nil {
		if !finite(*in.Position) {
			errs["position"] = "Posição inválida."
		}
		a.Position = *in.Position
	}
	text := func(field string, src *string, dst *string, min, max int, label string) {
		if src == nil {
			return
		}
		*dst = strings.TrimSpace(*src)
		if n := utf8.RuneCountInString(*dst); n < min || n > max {
			if min > 0 && n < min {
				errs[field] = "Informe " + label + "."
			} else {
				errs[field] = "Texto longo demais."
			}
		}
	}
	text("company", in.Company, &a.Company, 1, 120, "a empresa")
	text("role", in.Role, &a.Role, 1, 120, "o cargo")
	text("notes", in.Notes, &a.Notes, 0, 5000, "")
	text("source", in.Source, &a.Source, 0, 60, "")

	link := func(field string, src *string, dst **string) {
		if src == nil {
			return
		}
		v := strings.TrimSpace(*src)
		if v == "" {
			*dst = nil
			return
		}
		u, err := url.Parse(v)
		if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || len(v) > 2048 {
			errs[field] = "Use um link completo, começando com https://."
			return
		}
		*dst = &v
	}
	link("jobUrl", in.JobURL, &a.JobUrl)
	link("interviewUrl", in.InterviewURL, &a.InterviewUrl)

	if in.NextInterviewAt != nil {
		if *in.NextInterviewAt == "" {
			a.NextInterviewAt = nil
		} else if t, err := time.Parse(time.RFC3339, *in.NextInterviewAt); err != nil {
			errs["nextInterviewAt"] = "Data e hora inválidas."
		} else {
			v := t.UTC().Format(time.RFC3339)
			a.NextInterviewAt = &v
		}
	}
	if in.AppliedAt != nil {
		if *in.AppliedAt == "" {
			a.AppliedAt = nil
		} else if _, err := time.Parse(time.DateOnly, *in.AppliedAt); err != nil {
			errs["appliedAt"] = "Data inválida."
		} else {
			a.AppliedAt = in.AppliedAt
		}
	}
	if in.ResumeID != nil {
		if *in.ResumeID == "" {
			a.ResumeID = nil
		} else if id, err := uuid.Parse(*in.ResumeID); err != nil {
			errs["resumeId"] = "Currículo inválido."
		} else {
			v := id.String()
			a.ResumeID = &v
		}
	}
	if in.Requirements != nil {
		seen := map[string]bool{}
		out := []string{}
		for _, r := range *in.Requirements {
			r = strings.TrimSpace(r)
			if r == "" || seen[strings.ToLower(r)] {
				continue
			}
			if utf8.RuneCountInString(r) > 60 {
				errs["requirements"] = "Cada requisito pode ter no máximo 60 caracteres."
			}
			seen[strings.ToLower(r)] = true
			out = append(out, r)
		}
		if len(out) > 30 {
			errs["requirements"] = "Use no máximo 30 requisitos."
		}
		b, _ := json.Marshal(out)
		a.Requirements = string(b)
	}
	if in.WorkModel != nil {
		if !workModels[*in.WorkModel] {
			errs["workModel"] = "Modelo de trabalho inválido."
		}
		a.WorkModel = *in.WorkModel
	}
	if in.Favorite != nil {
		a.Favorite = *in.Favorite
	}
	return columnID, errs
}

func finite(f float64) bool { return !math.IsNaN(f) && !math.IsInf(f, 0) }
