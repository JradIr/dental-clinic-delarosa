export default function BarnabasLogo({ className = '', decorative = false }) {
  return (
    <img
      src="/logo.png?v=transparent"
      alt={decorative ? '' : 'Barnabas Dental'}
      className={className}
      aria-hidden={decorative || undefined}
      draggable="false"
    />
  );
}
