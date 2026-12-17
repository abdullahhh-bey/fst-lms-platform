import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Toast } from '../../components/index.jsx';

const NotifyContext = createContext(() => {});
export const useNotify = () => useContext(NotifyContext);

export function NotifyProvider({ children }) {
  const [toast, setToast] = useState(null);
  const notify = useCallback((message, variant = 'success') => setToast({ message, variant, id: Date.now() }), []);
  const value = useMemo(() => notify, [notify]);
  return <NotifyContext.Provider value={value}>
    {children}
    {toast && <Toast key={toast.id} message={toast.message} variant={toast.variant} onDismiss={() => setToast(null)} />}
  </NotifyContext.Provider>;
}
