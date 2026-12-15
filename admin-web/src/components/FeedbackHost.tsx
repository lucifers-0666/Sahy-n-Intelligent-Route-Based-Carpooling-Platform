import { useEffect, useState } from 'react';

export function notifyError(message: unknown) {
  window.dispatchEvent(new CustomEvent('sahyan:feedback', {
    detail: typeof message === 'string' && message.trim() ? message : 'The action could not be completed. Please retry.',
  }));
}

export function FeedbackHost() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const receive = (event: Event) => setMessage(String((event as CustomEvent).detail));
    window.addEventListener('sahyan:feedback', receive);
    return () => window.removeEventListener('sahyan:feedback', receive);
  }, []);
  if (!message) return null;
  return (
    <div role="alert" className="fixed bottom-5 right-5 left-5 sm:left-auto sm:max-w-md z-[100] rounded-xl border border-red-200 bg-white p-4 text-sm text-red-900 shadow-lg">
      <p className="font-semibold">Action not completed</p>
      <p className="mt-1 break-words">{message}</p>
      <button type="button" onClick={() => setMessage(null)} className="mt-3 rounded-md border border-red-200 px-3 py-1.5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
        Dismiss
      </button>
    </div>
  );
}
