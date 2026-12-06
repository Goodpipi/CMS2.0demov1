import { ShieldAlert, type LucideProps } from 'lucide-react';
import type { ComplianceRiskLevel } from '@/lib/storylineCompliance';
import '@/styles/compliance-risk-icon.css';

export function ComplianceRiskIcon({
  risk = 'medium',
  ...props
}: LucideProps & { risk?: ComplianceRiskLevel }) {
  return (
    <span className={`compliance-risk-icon risk-${risk}`}>
      <ShieldAlert size={15} strokeWidth={1.85} aria-hidden {...props} />
      <span className="compliance-risk-dot" aria-hidden />
    </span>
  );
}
