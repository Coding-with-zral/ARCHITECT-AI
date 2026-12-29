import React, { createContext, useCallback, useContext, useState } from 'react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({ notify: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems(prev => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setItems(prev => prev.filter(item => item.id !== id));
    }, 3200);
  }, []);

  const dismiss = (id: number) => {
    setItems(prev => prev.filter(item => item.id !== id));
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none">
        {items.map(item => (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border shadow-md text-sm font-medium transition-all ${
              item.tone === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : item.tone === 'info'
                  ? 'bg-surface-900 border-surface-700 text-white'
                  : 'bg-white border-surface-200 text-surface-900'
            }`}
          >
            <span>{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="text-xs opacity-70 hover:opacity-100 whitespace-nowrap shrink-0"
              aria-label="Dismiss notification"
            >
              Close
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
