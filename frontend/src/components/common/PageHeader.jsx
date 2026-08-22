export default function PageHeader({ title, subtitle, actions, kicker }) {
  return (
    <header className="page-header">
      <div className="page-header__copy">
        {kicker && <p className="page-header__kicker">{kicker}</p>}
        <h1 className="text-page-title break-words">{title}</h1>
        {subtitle && (
          <p className="text-caption page-header__subtitle mt-1 max-w-2xl">{subtitle}</p>
        )}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}
