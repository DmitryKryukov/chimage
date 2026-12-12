import { Component, type ErrorInfo, type ReactNode } from 'react';
import './ErrorBoundary.scss';

interface ErrorBoundaryProps {
  /** Название зоны для фолбэка, например «панель настроек». */
  area: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Локализует сбой в одной зоне оболочки: вместо белого экрана — понятный
 * фолбэк с кнопкой повтора. Ошибки сборки PNG в boundary не попадают:
 * они живут в статусе экспорта.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Единая точка об ошибке на уровне приложения; детали — в консоль разработчика.
    console.error(`[${this.props.area}]`, error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="error-boundary" role="alert">
        <p className="error-boundary__title">Что-то пошло не так</p>
        <p className="error-boundary__hint">
          Не получилось отрисовать: {this.props.area.toLowerCase()}. Остальные части редактора
          работают.
        </p>
        <button
          className="error-boundary__retry"
          type="button"
          onClick={() => this.setState({ error: null })}
        >
          Повторить
        </button>
      </div>
    );
  }
}
