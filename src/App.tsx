import { Profiler, useRef } from 'react';
import { Cover } from './components/Cover/Cover';
import { CoverViewport } from './components/CoverViewport/CoverViewport';
import { ErrorBoundary } from './components/ErrorBoundary/ErrorBoundary';
import { ErrorToastProvider } from './components/ErrorToasts/ErrorToasts';
import { Sidebar } from './components/Sidebar/Sidebar';
import { CoverProvider } from './context/CoverContext';
import { useTheme } from './hooks/useTheme';
import { useEditorIntro } from './hooks/useEditorIntro';
import { devCommit, devRender } from './dev/renderProbe';
import type { CoverState } from './types/cover';
import { showRelatedField } from './utils/fieldFocus';
import './app.scss';

/**
 * Оболочка редактора: панель настроек и предпросмотр обложки.
 * Здесь нет состояния полей и экспорта — всё живёт рядом со своими узлами.
 */
function Editor() {
  import.meta.env.DEV && devRender('Editor');
  const [theme, onThemeToggle] = useTheme();
  const coverRef = useRef<HTMLDivElement | null>(null);
  const appRef = useEditorIntro(coverRef);

  return (
    <Profiler
      id="editor"
      onRender={(_id, _phase, actualDuration) => import.meta.env.DEV && devCommit(actualDuration)}
    >
      <div className="app" ref={appRef} onFocus={showRelatedField}>
        <main className="app__workspace">
          <ErrorBoundary area="Предпросмотр обложки">
            <CoverViewport coverRef={coverRef}>
              <Cover ref={coverRef} />
            </CoverViewport>
          </ErrorBoundary>
        </main>
        <ErrorBoundary area="Панель настроек">
          <Sidebar theme={theme} onThemeToggle={onThemeToggle} coverRef={coverRef} />
        </ErrorBoundary>
      </div>
    </Profiler>
  );
}

export default function App({ initialState }: { initialState: CoverState }) {
  return (
    <ErrorToastProvider>
      <CoverProvider initialState={initialState}>
        <Editor />
      </CoverProvider>
    </ErrorToastProvider>
  );
}
