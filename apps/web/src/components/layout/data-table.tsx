import type { UseQueryResult } from '@tanstack/react-query';
import type { Paginated } from '@europass/shared';
import { cn } from 'cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface Column<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Right-aligns amounts and counts and gives their digits equal width. */
  numeric?: boolean;
  /** For example "hidden md:table-cell" to drop a column on small screens. */
  className?: string;
}

interface DataTableProps<T> {
  /** Names the table for screen readers. */
  label: string;
  query: UseQueryResult<Paginated<T>>;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  empty: React.ReactNode;
  onPageChange: (page: number) => void;
}

export function DataTable<T>({
  label,
  query,
  columns,
  rowKey,
  empty,
  onPageChange,
}: DataTableProps<T>) {
  const { data, error, refetch, isPlaceholderData } = query;
  if (error && !data) return <LoadError message={error.message} onRetry={() => void refetch()} />;
  if (data && data.total === 0) return <div className="px-5 pt-2 pb-8">{empty}</div>;

  const cellClass = (column: Column<T>) =>
    cn(
      'px-3 first:pl-5 last:pr-5',
      column.numeric && 'text-right tabular-nums',
      column.className,
    );
  return (
    <>
      <Table aria-label={label} aria-busy={!data || isPlaceholderData}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead key={column.header} className={cellClass(column)}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className={cn(isPlaceholderData && 'opacity-60')}>
          {data
            ? data.items.map((row) => (
                <TableRow key={rowKey(row)}>
                  {columns.map((column) => (
                    <TableCell
                      key={column.header}
                      className={cn('py-3 whitespace-normal', cellClass(column))}
                    >
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : Array.from({ length: 5 }, (_, index) => (
                <TableRow key={index}>
                  {columns.map((column) => (
                    <TableCell key={column.header} className={cn('py-3.5', cellClass(column))}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
      {data && <Pagination {...data} onPageChange={onPageChange} />}
    </>
  );
}

interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ total, page, pageSize, onPageChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1 && page === 1) return null;
  const first = (page - 1) * pageSize + 1;
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground"
    >
      <p>
        {first <= total ? `${first}–${Math.min(page * pageSize, total)} of ${total}` : `${total} in total`}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.min(page - 1, pages))}
        >
          <ChevronLeft aria-hidden /> Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-5 pt-2 pb-6">
      <p className="text-muted-foreground">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 pt-2">
      <div>
        <p className="font-medium">{title}</p>
        {children && <p className="max-w-prose text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  );
}
