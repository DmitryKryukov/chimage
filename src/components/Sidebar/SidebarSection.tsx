import type { ReactNode } from 'react';
import { devRender } from '../../dev/renderProbe';

interface SidebarSectionProps {
  /** Имя группы для скринридеров; видимых подписей у секций нет — группы разведены расстоянием. */
  title: string;
  children: ReactNode;
}

/** Секция сайдбара: логическая группа полей без видимого заголовка. Повторяющийся каркас — одна точка. */
export function SidebarSection({ title, children }: SidebarSectionProps) {
  import.meta.env.DEV && devRender('SidebarSection');
  return (
    <section className="sidebar__section" role="group" aria-label={title}>
      {children}
    </section>
  );
}
