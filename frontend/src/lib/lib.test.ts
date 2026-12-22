import { describe, expect, it } from "vitest";

import { matchesSearch } from "@/components/layout/search";
import { positionBetween } from "@/lib/board";
import { fileSize, interviewAlert, nextInterview, shortDate, toLocalInput } from "@/lib/format";
import { applicationFormSchema, interviewFormSchema } from "@/lib/schemas";
import { makeApplication, makeInterview } from "@/test/fixtures";

const now = Date.parse("2026-12-22T12:00:00Z");
const inHours = (h: number) => new Date(now + h * 3_600_000).toISOString();

describe("positionBetween", () => {
  it("põe o item no começo, no meio, no fim ou numa coluna vazia", () => {
    expect(positionBetween(undefined, 1000)).toBe(500);
    expect(positionBetween(1000, 2000)).toBe(1500);
    expect(positionBetween(2000, undefined)).toBe(3000);
    expect(positionBetween()).toBe(1000);
  });
});

describe("destaque de entrevistas", () => {
  it("avisa só quando falta até 2 dias", () => {
    const alert = (h: number) => interviewAlert(makeApplication({ interviews: [makeInterview(inHours(h))] }), now);
    expect(alert(5)).toBe("Entrevista em 5h");
    expect(alert(0.2)).toBe("Entrevista em 1h");
    expect(alert(30)).toBe("Entrevista amanhã");
    expect(alert(72)).toBeNull();
    expect(alert(-0.5)).toBe("Entrevista começou");
    expect(alert(-1)).toBeNull();
    expect(interviewAlert(makeApplication(), now)).toBeNull();
  });

  it("a próxima é a primeira que não passou, com uma hora de tolerância", () => {
    const [old, ongoing, later] = [inHours(-48), inHours(-0.5), inHours(20)].map((at) => makeInterview(at));
    expect(nextInterview(makeApplication({ interviews: [old, ongoing, later] }), now)).toBe(ongoing);
    expect(nextInterview(makeApplication({ interviews: [old, later] }), now)).toBe(later);
    expect(nextInterview(makeApplication({ interviews: [old] }), now)).toBeUndefined();
  });
});

describe("formatos", () => {
  it("não muda o dia de uma data sem fuso", () => {
    expect(shortDate("2026-12-01")).toMatch(/^1 de dez|^1 dez/);
  });

  it("mostra o tamanho do arquivo", () => {
    expect(fileSize(14)).toBe("1 KB");
    expect(fileSize(2.3 * 1024 * 1024)).toBe("2,3 MB");
  });
});

describe("busca", () => {
  const app = makeApplication({ company: "Itaú", role: "Engenheira", requirements: ["Go"], notes: "indicação da Bia" });
  it("ignora acentos e maiúsculas e exige todos os termos", () => {
    expect(matchesSearch(app, "itau GO")).toBe(true);
    expect(matchesSearch(app, "indicacao")).toBe(true);
    expect(matchesSearch(app, "itau python")).toBe(false);
    expect(matchesSearch(app, "  ")).toBe(true);
  });
});

describe("formulário de candidatura", () => {
  const form = {
    company: " Nimbus ",
    role: "Dev",
    columnId: "0b0f7c1e-6f0a-4c43-9a53-0d6f0f2f7a11",
    jobUrl: "",
    appliedAt: "",
    requirements: "Go, , React ",
    source: "",
    workModel: "",
    notes: "",
    resumeId: "",
    favorite: false,
  };

  it("limpa os textos e separa os requisitos", () => {
    const v = applicationFormSchema.parse(form);
    expect(v.company).toBe("Nimbus");
    expect(v.requirements).toEqual(["Go", "React"]);
  });

  it("recusa campos obrigatórios vazios e links que não são http", () => {
    const r = applicationFormSchema.safeParse({ ...form, company: " ", jobUrl: "javascript:alert(1)" });
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(["company", "jobUrl"]);
  });
});

describe("formulário de entrevista", () => {
  const form = { title: " RH ", at: "2026-12-23T14:00", url: "", notes: "" };

  it("envia a data em UTC e volta igual para o campo", () => {
    const v = interviewFormSchema.parse(form);
    expect(v.title).toBe("RH");
    expect(v.at).toMatch(/Z$/);
    expect(toLocalInput(v.at)).toBe("2026-12-23T14:00");
  });

  it("exige a data e recusa links que não são http", () => {
    const r = interviewFormSchema.safeParse({ ...form, at: "", url: "javascript:alert(1)" });
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(["at", "url"]);
  });
});
