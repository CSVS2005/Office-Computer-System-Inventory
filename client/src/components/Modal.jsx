import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Rnd } from 'react-rnd';

const modalWidths = {
  'max-w-md': 448,
  'max-w-3xl': 768,
  'max-w-4xl': 896,
  'max-w-5xl': 1024
};

function viewportLimits() {
  return {
    width: Math.max(window.innerWidth, 320),
    height: Math.max(window.innerHeight, 320)
  };
}

function dialogState(storageKey, defaultWidth, defaultHeight) {
  const viewport = viewportLimits();
  const maxWidth = Math.floor(viewport.width * 0.95);
  const maxHeight = Math.floor(viewport.height * 0.9);
  const width = Math.min(defaultWidth, maxWidth);
  const height = Math.min(defaultHeight, maxHeight);
  const centered = {
    x: Math.max(Math.round((viewport.width - width) / 2), 12),
    y: Math.max(Math.round((viewport.height - height) / 2), 12),
    width,
    height
  };

  if (!storageKey) return centered;

  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey));
    if (!stored) return centered;
    const storedWidth = Math.min(Math.max(stored.width, 320), maxWidth);
    const storedHeight = Math.min(Math.max(stored.height, 320), maxHeight);
    return {
      x: Math.min(Math.max(stored.x, 8), Math.max(viewport.width - storedWidth - 8, 8)),
      y: Math.min(Math.max(stored.y, 8), Math.max(viewport.height - storedHeight - 8, 8)),
      width: storedWidth,
      height: storedHeight
    };
  } catch (err) {
    console.error('Unable to restore modal position', err);
    return centered;
  }
}

function saveDialogState(storageKey, state) {
  if (!storageKey) return;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(state));
  } catch (err) {
    console.error('Unable to save modal position', err);
  }
}

export default function Modal({
  title,
  children,
  onClose,
  width = 'max-w-3xl',
  draggable = false,
  footer = null,
  storageKey = '',
  minWidth = 360,
  minHeight = 320,
  maxWidth = '95vw',
  maxHeight = '90vh',
  defaultWidth,
  defaultHeight = 700
}) {
  const fallbackWidth = defaultWidth || modalWidths[width] || 768;
  const responsiveMinimums = typeof window === 'undefined'
    ? { minWidth, minHeight }
    : {
      minWidth: Math.min(minWidth, Math.floor(window.innerWidth * 0.95)),
      minHeight: Math.min(minHeight, Math.floor(window.innerHeight * 0.9))
    };
  const [rndState, setRndState] = useState(() => (
    typeof window === 'undefined'
      ? { x: 0, y: 0, width: fallbackWidth, height: defaultHeight }
      : dialogState(storageKey, fallbackWidth, defaultHeight)
  ));

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  if (draggable) {
    const draggableModal = (
      <div className="fixed inset-0 z-[1000] overflow-hidden bg-ink/35 p-3 sm:p-4">
        <Rnd
          bounds="window"
          dragHandleClassName="modal-drag-handle"
          enableResizing={{
            top: true,
            right: true,
            bottom: true,
            left: true,
            topRight: true,
            bottomRight: true,
            bottomLeft: true,
            topLeft: true
          }}
          position={{ x: rndState.x, y: rndState.y }}
          size={{ width: rndState.width, height: rndState.height }}
          minWidth={responsiveMinimums.minWidth}
          minHeight={responsiveMinimums.minHeight}
          maxWidth={maxWidth}
          maxHeight={maxHeight}
          onDragStop={(event, data) => {
            const nextState = { ...rndState, x: data.x, y: data.y };
            setRndState(nextState);
            saveDialogState(storageKey, nextState);
          }}
          onResizeStop={(event, direction, ref, delta, position) => {
            const nextState = {
              x: position.x,
              y: position.y,
              width: ref.offsetWidth,
              height: ref.offsetHeight
            };
            setRndState(nextState);
            saveDialogState(storageKey, nextState);
          }}
          className="overflow-hidden rounded-xl border border-white/80 bg-slate-50 shadow-[0_24px_70px_rgba(15,23,42,0.28)]"
        >
          <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl bg-slate-50">
            <div className="modal-drag-handle flex cursor-move select-none items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3.5">
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <button className="btn-secondary p-2" onClick={onClose} aria-label="Close modal">
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer ? (
              <div className="shrink-0 border-t border-slate-200 bg-white/95 px-5 py-3">
                {footer}
              </div>
            ) : null}
          </div>
        </Rnd>
      </div>
    );

    return typeof document === 'undefined' ? draggableModal : createPortal(draggableModal, document.body);
  }

  const fixedModal = (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-ink/35 p-4">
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

  return typeof document === 'undefined' ? fixedModal : createPortal(fixedModal, document.body);
}
