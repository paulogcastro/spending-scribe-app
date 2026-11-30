import * as React from 'react';
import { cn } from '@/lib/utils';

interface CurrencyInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: number | string;
  onChange: (value: number) => void;
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatCents(cents: number): string {
  const safeCents = Number.isFinite(cents) && cents > 0 ? Math.floor(cents) : 0;
  return currencyFormatter.format(safeCents / 100);
}

function toCents(value: number | string): number {
  const numeric = typeof value === 'string' ? parseFloat(value) : value;
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.round(numeric * 100);
}

export const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ className, value, onChange, onFocus, onBlur, ...props }, ref) => {
    const displayValue = formatCents(toCents(value));

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const digits = e.target.value.replace(/\D/g, '');
      // Limita a 12 dígitos (até R$ 9.999.999.999,99) para evitar perda de precisão IEEE 754
      const trimmed = digits.slice(0, 12);
      const cents = trimmed ? parseInt(trimmed, 10) : 0;
      onChange(cents / 100);
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      // Mantém o cursor no final para digitação contínua estilo app bancário
      const target = e.currentTarget;
      window.requestAnimationFrame(() => {
        const len = target.value.length;
        try {
          target.setSelectionRange(len, len);
        } catch {
          // Alguns navegadores não suportam setSelectionRange em certos contextos
        }
      });
      onFocus?.(e);
    };

    return (
      <div className="relative min-w-0">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          R$
        </span>
        <input
          type="text"
          inputMode="numeric"
          className={cn(
            'flex h-11 w-full rounded-md border border-input bg-card px-3 py-2 pl-9 text-right text-base tabular-nums transition-colors file:border-0 file:bg-card file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm',
            className
          )}
          ref={ref}
          value={displayValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={onBlur}
          placeholder="0,00"
          {...props}
        />
      </div>
    );
  }
);

CurrencyInput.displayName = 'CurrencyInput';
