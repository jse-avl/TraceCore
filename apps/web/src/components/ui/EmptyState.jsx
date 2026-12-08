export function EmptyState({ icon = null, title, description, action = null }) {
  return (
    <div
      className="tc-card"
      style={{
        textAlign: 'center',
        padding: '32px 20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
      }}
    >
      {icon && <div style={{ color: 'var(--tc-text-subtle)' }}>{icon}</div>}
      <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{title}</h3>
      {description && (
        <p style={{ margin: 0, maxWidth: 420, color: 'var(--tc-text-muted)', fontSize: '0.92rem' }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
