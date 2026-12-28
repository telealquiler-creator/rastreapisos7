import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f4f6f9] p-4 text-[#0f2342]">
          <div className="w-full max-w-md rounded-xl border border-[#dce3ec] bg-white p-6 text-center shadow-sm">
            <h1 className="font-display text-xl font-extrabold text-[#06143d]">
              Se ha producido un problema
            </h1>
            <p className="mt-2 text-sm text-[#5c6f84]">
              No se pudo completar una operación de datos. Recarga la página
              para intentarlo de nuevo.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 h-10 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white transition-colors hover:bg-[#e63e28]"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
