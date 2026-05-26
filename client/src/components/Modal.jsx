import { X } from 'lucide-react';

export default function Modal({ title, children, onClose, width = 'max-w-3xl' }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4">
      <div className={`max-h-[92vh] w-full ${width} overflow-hidden rounded-lg bg-white shadow-soft`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-lg font-bold text-ink">{title}</h3>
          <button className="btn-secondary p-2" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[calc(92vh-68px)] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
