/**
 * Dev-only пробник рендеров и коммитов: замеряет, сколько компонентов
 * перерисовывается за одно событие ввода и сколько времени занимает коммит.
 * В прод-сборке вызовы вырезаются (`import.meta.env.DEV && …`).
 */
const counts: Record<string, number> = {};
const commits: number[] = [];

export function devRender(name: string): void {
  counts[name] = (counts[name] ?? 0) + 1;
}

export function devCommit(actualDuration: number): void {
  commits.push(Number(actualDuration.toFixed(3)));
}

export interface DevProbe {
  reset: () => void;
  counts: Record<string, number>;
  commits: number[];
  total: () => number;
}

function install(): DevProbe {
  const probe: DevProbe = {
    reset: () => {
      for (const key of Object.keys(counts)) delete counts[key];
      commits.length = 0;
    },
    counts,
    commits,
    total: () => Object.values(counts).reduce((sum, n) => sum + n, 0),
  };
  (window as unknown as { __renderProbe?: DevProbe }).__renderProbe = probe;
  return probe;
}

export const devProbe = typeof window === 'undefined' ? undefined : install();
