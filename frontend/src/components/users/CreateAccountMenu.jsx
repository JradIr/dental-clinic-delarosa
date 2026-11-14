import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

export default function CreateAccountMenu({ items }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!items?.length) return null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="btn-primary"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        Create account
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-30 mt-2 min-w-[15.5rem] overflow-hidden rounded-xl border border-clinic-100 bg-[var(--color-surface,#fff)] py-1 shadow-lg"
        >
          {items.map((item) => (
            <Link
              key={item.to}
              role="menuitem"
              to={item.to}
              className="block px-4 py-2.5 text-sm font-medium text-clinic-heading hover:bg-clinic-50"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
