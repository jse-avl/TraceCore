import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

const ICONOS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
};

export function AlertBanner({ tono = 'info', title, children, action = null }) {
  const Icon = ICONOS[tono] ?? Info;
  const role = tono === 'danger' || tono === 'warning' ? 'alert' : 'status';

  return (
    <div className={`tc-banner tc-banner--${tono}`} role={role}>
      <Icon size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      <div className="tc-banner__content">
        {title && <p className="tc-banner__title">{title}</p>}
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}
