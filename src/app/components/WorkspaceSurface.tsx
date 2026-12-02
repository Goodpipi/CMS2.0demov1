import { forwardRef, useEffect, type ComponentPropsWithoutRef } from 'react';
import '@/styles/workbench.css';
import '@/styles/workbench-v3.css';
import '@/styles/workbench-glass.css';
import '@/styles/workbench-scrollbars.css';
import '@/styles/ppt-slide-stage.css';

/** Keep the workspace's visual layers together and load them on first entry. */
export default forwardRef<HTMLDivElement, ComponentPropsWithoutRef<'div'>>(
  function WorkspaceSurface(props, ref) {
    useEffect(() => {
      const idleTimers = new Map<HTMLElement, number>();
      const onScroll = (event: Event) => {
        const element = event.target;
        if (!(element instanceof HTMLElement)) return;
        const timer = idleTimers.get(element);
        if (timer === undefined) element.setAttribute('data-workbench-scrolling', '');
        else window.clearTimeout(timer);
        idleTimers.set(element, window.setTimeout(() => {
          element.removeAttribute('data-workbench-scrolling');
          idleTimers.delete(element);
        }, 450));
      };

      // Scroll events don't bubble. Capture also reaches dialogs and portaled lists.
      document.addEventListener('scroll', onScroll, { capture: true, passive: true });
      return () => {
        document.removeEventListener('scroll', onScroll, true);
        for (const [element, timer] of idleTimers) {
          window.clearTimeout(timer);
          element.removeAttribute('data-workbench-scrolling');
        }
      };
    }, []);
    return <div {...props} ref={ref} />;
  }
);
