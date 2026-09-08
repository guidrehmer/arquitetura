// components/ModuleShell.tsx
// Casca comum dos módulos: cabeçalho, dica vazia, formulário, erro, aviso de
// resposta incompleta e o card de resultado — sempre nesta ordem.
import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyHint } from "@/components/ui/EmptyHint";

type Props = {
  title: string;
  subtitle: string;
  cost: number | string;
  hint: string;
  loading: boolean;
  error: string | null;
  missing?: string[];
  result: ReactNode | null;
  children: ReactNode; // o formulário
};

export function ModuleShell({ title, subtitle, cost, hint, loading, error, missing, result, children }: Props) {
  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl">{title}</h2>
        <p className="text-[var(--text-muted)]">{`${subtitle} Custo: ${cost} tokens.`}</p>
      </header>

      {!result && !loading && <EmptyHint>{hint}</EmptyHint>}

      <Card>{children}</Card>

      {error && (
        <Card className="border-[var(--danger)]">
          <p role="alert" className="text-[var(--danger)]">{error}</p>
        </Card>
      )}

      {missing && missing.length > 0 && (
        <p role="status" className="text-sm text-[var(--text-muted)]">
          Resposta incompleta: faltou {missing.join(", ")}.
        </p>
      )}

      {result && <Card className="space-y-4">{result}</Card>}
    </div>
  );
}
