import type { ComponentChildren } from 'preact';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  full?: boolean;
  disabled?: boolean;
  /** Se informado, renderiza um link (<a>) com aparência de botão. */
  href?: string;
  type?: 'button' | 'submit';
  onClick?: (e: MouseEvent) => void;
  'aria-label'?: string;
  children?: ComponentChildren;
}

export function Button({ variant = 'primary', size = 'md', full, disabled, href, type = 'button', onClick, children, ...rest }: ButtonProps) {
  const cls = `btn btn--${variant}${size !== 'md' ? ` btn--${size}` : ''}${full ? ' btn--full' : ''}`;
  if (href !== undefined) {
    return (<a class={cls} href={href} aria-disabled={disabled || undefined} {...rest}>{children}</a>);
  }
  return (<button class={cls} type={type} disabled={disabled} onClick={onClick} {...rest}>{children}</button>);
}
