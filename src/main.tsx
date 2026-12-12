import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadCoverState } from './state/coverStorage';

const container = document.getElementById('root');
if (!container) throw new Error('Не найден корневой элемент #root');

// Фото восстанавливается до монтирования: асинхронное чтение не заменит
// изображение, которое пользователь уже успел выбрать в редакторе.
void loadCoverState().then((initialState) => {
  createRoot(container).render(
    <StrictMode>
      <App initialState={initialState} />
    </StrictMode>,
  );
});
