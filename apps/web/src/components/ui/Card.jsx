export function Card({ title, action, compact = false, className = '', children }) {
  return (
    <section className={`tc-card ${compact ? 'tc-card--compact' : ''} ${className}`.trim()}>
      {(title || action) && (
        <header className="tc-card__header">
          {title && <h2 className="tc-card__title">{title}</h2>}
          {action && <div>{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, icon = null }) {
  return (
    <article className="tc-stat">
      <div className="tc-stat__label">
        <span>{label}</span>
        {icon}
      </div>
      <div className="tc-stat__value">{value}</div>
      {hint && <div className="tc-stat__hint">{hint}</div>}
    </article>
  );
}
