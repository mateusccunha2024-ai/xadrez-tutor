export interface SkeletonProps {
  width?: string;
  height?: string;
  radius?: string;
  /** Texto lido por leitor de tela (só no primeiro bloco). */
  label?: string;
}

export function Skeleton({ width = '100%', height = '16px', radius = 'var(--r-sm)', label }: SkeletonProps) {
  return (
    <span class="skel" style={{ width, height, borderRadius: radius }} role={label ? 'status' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
  );
}
