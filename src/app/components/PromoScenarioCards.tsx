import { PROMO_SCENARIOS } from '@/lib/promoScenarios';

export function PromoScenarioCards({ onSelect }: { onSelect: (scenarioId: string) => void }) {
  return (
    <div className="promo-scenario-grid">
      {PROMO_SCENARIOS.map((scenario) => (
        <button
          key={scenario.id}
          type="button"
          className="promo-scenario-card"
          onClick={() => onSelect(scenario.id)}
        >
          <strong>{scenario.title}</strong>
          <span>{scenario.summary}</span>
        </button>
      ))}
    </div>
  );
}
