import { useRef, useState } from 'react';
import { Download, Upload, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { parseBackup, isLegacyBackup, hasCorruptedExpenseDomain, type FinanceBackup } from '@/lib/backup';
import { markCloudPushPending } from '@/lib/cloudSync';
import { setPostReloadNotice } from '@/lib/postReloadNotice';
import { toast } from 'sonner';

export function BackupControls({
  exportBackup,
  restoreBackup,
}: {
  exportBackup: () => FinanceBackup;
  restoreBackup: (backup: FinanceBackup, options?: { allowCorruptedOverwrite?: boolean }) => { legacy: boolean };
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<FinanceBackup | null>(null);
  const corruptedLocalDomain = pending?.version === 3 && hasCorruptedExpenseDomain(localStorage);

  const download = () => {
    try {
      const backup = exportBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `controle-gastos-backup-${backup.exportedAt.slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Cópia de segurança salva com todos os seus dados.');
    } catch {
      toast.error('Não foi possível exportar a cópia de segurança.');
    }
  };

  const load = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Arquivo muito grande.');
      setPending(parseBackup(await file.text()));
    } catch {
      toast.error('Arquivo de cópia de segurança inválido. Seus dados atuais não foram alterados.');
    }
    if (input.current) input.current.value = '';
  };

  const monthCount = pending ? Object.keys(pending.months).length : 0;
  const planCount = pending?.cyclePlanning ? Object.keys(pending.cyclePlanning.plans).length : 0;
  const isV1 = Boolean(pending && isLegacyBackup(pending));

  return (
    <>
      <Button variant="outline" className="h-11 sm:h-9" onClick={download}>
        <Download className="mr-1.5 h-4 w-4" />
        Exportar backup
      </Button>
      <Button variant="outline" className="h-11 sm:h-9" onClick={() => input.current?.click()}>
        <Upload className="mr-1.5 h-4 w-4" />
        Restaurar backup
      </Button>
      <input
        ref={input}
        className="hidden"
        type="file"
        accept=".json,application/json"
        aria-label="Arquivo de cópia de segurança"
        onChange={event => void load(event.target.files?.[0])}
      />
      <Dialog open={pending !== null} onOpenChange={open => { if (!open) setPending(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Restaurar cópia de segurança?
            </DialogTitle>
            <DialogDescription>
              Confira o que será atualizado antes de confirmar:
            </DialogDescription>
          </DialogHeader>
          {pending && (
            <ul className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3.5 text-xs text-muted-foreground">
              <li>
                <strong className="text-foreground">Conteúdo do arquivo:</strong> {monthCount}{' '}
                {monthCount === 1 ? 'registro mensal' : 'registros mensais'}
                {planCount > 0 ? ` e ${planCount} ${planCount === 1 ? 'planejamento de ciclo' : 'planejamentos de ciclo'}` : ''}.
              </li>
              <li>
                <strong className="text-foreground">O que será substituído:</strong>{' '}
                {isV1
                  ? 'apenas os registros mensais antigos.'
                  : pending.version === 3
                    ? 'seus ciclos, planejamentos, despesas, grupos, categorias e formas de pagamento.'
                    : 'seus registros mensais, ciclos e planejamentos.'}
              </li>
              {pending.version !== 3 && (
                <li>
                  <strong className="text-foreground">O que será preservado:</strong> suas despesas por ciclo, grupos, categorias e formas de pagamento atuais continuam intactos.
                </li>
              )}
              <li>
                <strong className="text-foreground">Segurança:</strong>{' '}
                {corruptedLocalDomain
                  ? 'os dados locais atuais de despesas estão com erro de leitura; uma cópia de contingência será guardada automaticamente.'
                  : 'recomendamos exportar uma cópia atual antes de continuar.'}
              </li>
            </ul>
          )}
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button variant="outline" className="h-11 sm:h-10" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button
              className="h-11 sm:h-10"
              onClick={() => {
                if (!pending) return;
                try {
                  const { legacy } = restoreBackup(pending, { allowCorruptedOverwrite: corruptedLocalDomain });
                  const version = pending.version;
                  if (!legacy) markCloudPushPending();
                  setPending(null);
                  setPostReloadNotice({
                    message: legacy
                      ? 'Registros mensais restaurados. Seus ciclos, planejamentos e despesas atuais foram preservados.'
                      : version === 2
                        ? 'Ciclos e planejamentos restaurados. Suas despesas e cadastros atuais foram preservados.'
                        : 'Cópia de segurança restaurada com sucesso.',
                    tab: 'settings',
                  });
                  window.location.reload();
                } catch {
                  toast.error('Não foi possível restaurar o arquivo. Seus dados anteriores foram preservados.');
                }
              }}
            >
              Substituir e restaurar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
