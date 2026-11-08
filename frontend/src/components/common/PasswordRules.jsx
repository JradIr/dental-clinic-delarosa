import { passwordRuleStates } from '../../utils/namePassword';

export default function PasswordRules({ password }) {
  const rules = passwordRuleStates(password);

  return (
    <ul className="password-rules" aria-label="Password requirements">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={`password-rules__item${rule.met ? ' password-rules__item--met' : ''}`}
        >
          <span className="password-rules__mark" aria-hidden="true">
            {rule.met ? '✓' : '○'}
          </span>
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
