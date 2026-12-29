interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = true,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-xl border border-surface-200 shadow-xl w-full max-w-md p-6">
        <h3 className="text-lg font-semibold text-surface-900">{title}</h3>
        <p className="text-sm text-surface-600 mt-2">{description}</p>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-surface-100">
          <button type="button" className="btn-secondary whitespace-nowrap shrink-0" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`${danger ? 'btn-danger' : 'btn-primary'} whitespace-nowrap shrink-0`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
