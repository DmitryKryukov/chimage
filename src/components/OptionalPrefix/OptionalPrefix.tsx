import { useLayoutEffect, useRef } from 'react';
import { InlineText } from '../InlineText/InlineText';
import './OptionalPrefix.scss';

interface OptionalPrefixProps {
  fieldId: string;
  value: string;
  onChange: (value: string) => void;
  hidden: boolean;
  placeholder: string;
  ariaLabel: string;
  className: string;
}

/** Общий слот необязательного префикса; измеряется его несжатое содержимое. */
export function OptionalPrefix({ hidden, className, ...textProps }: OptionalPrefixProps) {
  const slotRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const slot = slotRef.current;
    const content = contentRef.current;
    if (!slot || !content) return;
    const measure = () => slot.style.setProperty('--prefix-width', `${content.offsetWidth}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={slotRef} className={`optional-prefix${hidden ? ' optional-prefix--hidden' : ''}`}>
      <span ref={contentRef} className="optional-prefix__content">
        <InlineText {...textProps} className={className} />
        <span className="optional-prefix__space"> </span>
      </span>
    </span>
  );
}
