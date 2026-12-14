import { useEffect, useState } from 'react';

type ApiStatus = 'carregando' | 'ok' | 'erro';

export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('carregando');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => setApiStatus(res.ok ? 'ok' : 'erro'))
      .catch(() => setApiStatus('erro'));
  }, []);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-stone-50 p-6 text-center">
      <h1 className="text-3xl font-bold text-stone-900">Loja de Acessórios</h1>
      <p className="text-stone-600">Setup do projeto funcionando.</p>
      <p className="rounded-full bg-white px-4 py-2 text-sm shadow">
        API: <strong>{apiStatus}</strong>
      </p>
    </main>
  );
}
