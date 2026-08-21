import { FaTooth } from 'react-icons/fa';

export default function PublicBackground() {
  return (
    <div className="public-bg-animation" aria-hidden>
      <div className="public-bg-shape" />
      <div className="public-bg-shape" />
      <div className="public-bg-shape" />
      <div className="public-bg-shape" />
      <span className="public-bg-glow public-bg-glow--1" />
      <span className="public-bg-glow public-bg-glow--2" />
      <span className="public-bg-glow public-bg-glow--3" />
      <span className="public-bg-grid" />
      <div className="public-float-icon">
        <FaTooth />
      </div>
      <div className="public-float-icon">
        <FaTooth />
      </div>
    </div>
  );
}
