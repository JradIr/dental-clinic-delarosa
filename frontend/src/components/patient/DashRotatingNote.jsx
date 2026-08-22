import { useEffect, useState } from 'react';
import { CLINIC_HOURS } from '../../config/publicContent';

const HOME_NOTES = [
  `We are open ${CLINIC_HOURS.days}, ${CLINIC_HOURS.open} to ${CLINIC_HOURS.close}, with lunch from ${CLINIC_HOURS.lunch}.`,
  'Please arrive a few minutes early so we can check you in calmly before your visit.',
  'Online bookings are held until GCash payment is verified. Upload your receipt to confirm the slot.',
  'Barnabas means “son of encouragement.” That is how we care for every patient who walks in.',
  'Walk-ins are welcome when a slot opens. Call ahead if you can so we can try to fit you in.',
];

function pickNextIndex(current) {
  if (HOME_NOTES.length < 2) return 0;
  let next = Math.floor(Math.random() * HOME_NOTES.length);
  while (next === current) {
    next = Math.floor(Math.random() * HOME_NOTES.length);
  }
  return next;
}

export default function DashRotatingNote() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * HOME_NOTES.length));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => pickNextIndex(current));
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div>
      <p key={index} className="dash-note" aria-live="polite">
        {HOME_NOTES[index]}
      </p>
    </div>
  );
}
