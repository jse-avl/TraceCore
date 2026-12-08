/**
 * Botón accesible con objetivo táctil mínimo de 44 px (RNF-08).
 */
export function Button({
  variant = 'primary',
  block = false,
  iconOnly = false,
  loading = false,
  type = 'button',
  className = '',
  disabled = false,
  children,
  ...props
}) {
  const classes = [
    'tc-btn',
    `tc-btn--${variant}`,
    block ? 'tc-btn--block' : '',
    iconOnly ? 'tc-btn--icon' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} disabled={disabled || loading} {...props}>
      {loading ? 'Procesando…' : children}
    </button>
  );
}
