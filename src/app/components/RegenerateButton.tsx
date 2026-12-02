import { RotateCw } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

interface RegenerateButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export function RegenerateButton({ label, onClick, disabled }: RegenerateButtonProps) {
  return (
    <Tooltip delayDuration={200} disableHoverableContent>
      <TooltipTrigger asChild>
        <button type="button" data-action="quiet" data-icon-only aria-label={label}
          disabled={disabled} onClick={onClick}>
          <RotateCw size={16} aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={5}>重新生成</TooltipContent>
    </Tooltip>
  );
}
