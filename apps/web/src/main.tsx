import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { ApiRequestError } from './api/client';
import { router } from './routes/router';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Tenta de novo só em falhas de rede/servidor. Erros como 401, 403 e 404
      // não vão mudar se repetirmos a requisição.
      retry: (failureCount, error) => {
        const isClientError =
          error instanceof ApiRequestError && error.status >= 400 && error.status < 500;
        return !isClientError && failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
