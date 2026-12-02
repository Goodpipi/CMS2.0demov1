import { ShieldAlert, type LucideProps } from 'lucide-react';
import '@/styles/compliance-risk-icon.css';

export function ComplianceRiskIcon(props: LucideProps) {
  return (
    <>
      <ShieldAlert size={15} strokeWidth={1.85} aria-hidden {...props} />
      <span className="compliance-risk-dot" aria-hidden />
    </>
  );
}
