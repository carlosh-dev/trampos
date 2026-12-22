import { Download, FolderOpen } from "lucide-react";

import { FormError } from "@/components/form/form-field";
import { selectClass } from "@/components/form/select-class";
import { ListSection } from "@/components/layout/list-section";
import { Button } from "@/components/ui/button";
import { leadOptions, useOpenDataDir, useSaveBackup, useSettings, useUpdateSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export function SettingsView() {
  const { data, isPending, error, refetch } = useSettings();
  const update = useUpdateSettings();
  const backup = useSaveBackup();
  const openDir = useOpenDataDir();
  // Mostra a escolha na hora; se falhar, volta ao valor salvo.
  const lead = update.isPending ? update.variables.interviewLead : data?.interviewLead;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pt-[18px] pb-5">
      <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>

      {error && (
        <div className="flex items-center gap-3">
          <FormError message={`Não foi possível carregar as configurações: ${error.message}`} />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}
      {isPending && <div role="status" aria-label="Carregando as configurações" className="h-40 max-w-3xl animate-pulse rounded-[10px] bg-card" />}

      {data && (
        <div className="flex max-w-3xl flex-col gap-4">
          <ListSection title="Avisos">
            <Row
              title={<label htmlFor="interview-lead">Avisar antes das entrevistas</label>}
              text="Vale para todas as entrevistas marcadas."
              error={update.error && `Não foi possível salvar: ${update.error.message}`}
            >
              <select
                id="interview-lead"
                className={cn(selectClass, "w-44")}
                value={lead}
                onChange={(e) => update.mutate({ interviewLead: Number(e.target.value) })}
              >
                {leadOptions.map((o) => (
                  <option key={o.minutes} value={o.minutes}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Row>
          </ListSection>

          <ListSection title="Seus dados">
            <Row
              title="Backup"
              text="Salva um arquivo com tudo: candidaturas, entrevistas, lembretes e currículos."
              error={backup.error?.message}
            >
              <Button variant="outline" disabled={backup.isPending} onClick={() => backup.mutate()}>
                <Download /> Salvar backup
              </Button>
            </Row>
            {backup.data && (
              <li role="status" className="px-3 pb-3 text-[12.5px] break-all text-success">
                Backup salvo em {backup.data}
              </li>
            )}
            <Row
              title="Pasta dos dados"
              text={<span className="break-all select-text">{data.dataDir}</span>}
              error={openDir.error && "Não foi possível abrir a pasta."}
            >
              <Button variant="outline" onClick={() => openDir.mutate()}>
                <FolderOpen /> Abrir pasta
              </Button>
            </Row>
            <li className="border-t border-sidebar-border px-3 py-3 text-[12.5px] text-muted-foreground">
              Para restaurar um backup, feche o Trampos, renomeie o arquivo para trampos.db e coloque nessa pasta no lugar do atual.
            </li>
          </ListSection>
        </div>
      )}
    </main>
  );
}

type RowProps = { title: React.ReactNode; text: React.ReactNode; error?: string | null; children: React.ReactNode };

function Row({ title, text, error, children }: RowProps) {
  return (
    <li className="flex items-center gap-4 border-sidebar-border px-3 py-3 not-first:border-t">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        <div className="mt-0.5 text-[12.5px] text-muted-foreground">{text}</div>
        {error && <FormError message={error} />}
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}
