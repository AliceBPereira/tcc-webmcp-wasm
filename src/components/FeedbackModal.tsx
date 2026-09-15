import { PaperButton } from './PaperButton';

type FeedbackModalProps = {
  isOpen: boolean;
  eyebrow: string;
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel: string;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
};

export function FeedbackModal({
  isOpen,
  eyebrow,
  title,
  description,
  primaryLabel,
  secondaryLabel,
  onPrimaryAction,
  onSecondaryAction,
}: FeedbackModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="feedback-overlay" role="presentation">
      <div className="feedback-modal" role="dialog" aria-modal="true" aria-labelledby="feedback-modal-title">
        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">{eyebrow}</p>
        <h2 id="feedback-modal-title" className="mt-3 text-2xl font-semibold leading-tight text-[color:var(--ink)] sm:text-[2rem]">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-black/70">{description}</p>

        <div className="feedback-modal__actions mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <PaperButton autoFocus onClick={onPrimaryAction}>
            {primaryLabel}
          </PaperButton>
          <PaperButton variant="secondary" onClick={onSecondaryAction}>
            {secondaryLabel}
          </PaperButton>
        </div>
      </div>
    </div>
  );
}
