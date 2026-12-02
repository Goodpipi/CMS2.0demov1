import { Building2, ChevronRight, Globe, Map, Satellite, Stethoscope, Users, type LucideIcon } from 'lucide-react';
import { PROMO_SCENARIOS } from '@/lib/promoScenarios';

const SCENARIO_ICONS: Record<string, LucideIcon> = {
  department: Users,
  national: Globe,
  city: Building2,
  regional: Map,
  hospital: Stethoscope,
  satellite: Satellite,
};

export function PromoScenarioCards({ onSelect }: { onSelect: (scenarioId: string) => void }) {
  return (
    <div className="promo-scenario-grid" role="group" aria-label="会议模板">
      {PROMO_SCENARIOS.map((scenario) => {
        const Icon = SCENARIO_ICONS[scenario.id] ?? Users;
        return (
          <button
            key={scenario.id}
            type="button"
            className="promo-scenario-card"
            onClick={() => onSelect(scenario.id)}
          >
            <Icon className="promo-scenario-icon" size={18} aria-hidden />
            <strong>{scenario.title}</strong>
            <ChevronRight size={14} aria-hidden />
            <span>{scenario.summary}</span>
          </button>
        );
      })}
    </div>
  );
}
