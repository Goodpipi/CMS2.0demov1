import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { ArrowRight } from 'lucide-react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { secondary?: boolean };

export const NextStepButton = forwardRef<HTMLButtonElement, Props>(function NextStepButton(
  { children, secondary = false, disabled, type = 'button', className = '', ...props }, ref
) {
  const label = typeof children === 'string' ? children.replace(/^(?:下一步|Next step)\s*[:：]\s*/i, '') : children;
  return (
    <button {...props} ref={ref} type={type} disabled={disabled}
      className={`next-step-button ${className}`.trim()} data-action={secondary ? 'secondary' : 'primary'}>
      <span className="next-step-label">{label}</span>
      <ArrowRight className="next-step-arrow" size={17} strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
});
