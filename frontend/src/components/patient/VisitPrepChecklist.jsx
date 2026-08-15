const PREP_ITEMS = [
  'Arrive 10–15 minutes early',
  'Bring a valid ID',
  'Note any medicines or allergies to share',
];

export default function VisitPrepChecklist() {
  return (
    <div className="dash-prep">
      <p className="dash-prep__label">Before your visit</p>
      <ul className="dash-prep__list">
        {PREP_ITEMS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
