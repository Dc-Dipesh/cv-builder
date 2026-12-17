import { EXPORT_KINDS, type ExportKind, type ReportRange } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { reportsService } from '@/services/reports.service';
import { saveFile } from '@/utils/save-file';

const LABELS: Record<ExportKind, { title: string; note: string }> = {
  monthly: { title: 'Monthly totals', note: 'In the chosen period' },
  charges: { title: 'Charges', note: 'In the chosen period' },
  payments: { title: 'Payments', note: 'In the chosen period' },
  users: { title: 'Users and balances', note: 'Everyone, as of now' },
};

export function ExportMenu({ range }: { range: ReportRange }) {
  const download = useMutation({
    mutationFn: async (kind: ExportKind) => {
      const csv = await reportsService.exportCsv({ kind, ...range });
      saveFile(csv, kind === 'users' ? `users_${range.to}.csv` : `${kind}_${range.from}_to_${range.to}.csv`);
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={download.isPending}>
          <Download aria-hidden /> {download.isPending ? 'Exporting' : 'Export CSV'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {EXPORT_KINDS.map((kind) => (
          <DropdownMenuItem key={kind} onSelect={() => download.mutate(kind)}>
            <span>
              <span className="block font-medium">{LABELS[kind].title}</span>
              <span className="block text-sm text-muted-foreground">{LABELS[kind].note}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
