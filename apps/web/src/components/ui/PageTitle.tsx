/**
 * Título da aba do navegador. No React 19, um <title> renderizado em qualquer
 * componente é movido automaticamente para o <head> da página.
 */
export function PageTitle({ title }: { title?: string }) {
  return <title>{title ? `${title} | Mylla Acessórios` : 'Mylla Acessórios'}</title>;
}
