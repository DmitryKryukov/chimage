import { Component, type ContextType, type ErrorInfo, type ReactNode } from 'react';
import { ErrorToastContext } from '../ErrorToasts/ErrorToasts';
import './ErrorBoundary.scss';

interface ErrorBoundaryProps {
  /** Название зоны для фолбэка, например «панель настроек». */
  area: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** В месте сбоя остаётся кнопка повтора, доступная и после закрытия тоста. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static contextType = ErrorToastContext;
  declare context: ContextType<typeof ErrorToastContext>;
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.context(`Не удалось открыть раздел «${this.props.area}».`);
    console.error(`[${this.props.area}]`, error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="error-boundary">
        <button
          className="error-boundary__retry"
          type="button"
          onClick={() => this.setState({ error: null })}
        >
          Загрузить снова · {this.props.area}
        </button>
      </div>
    );
  }
}
