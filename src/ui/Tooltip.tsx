import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useLayoutEffect,
  type ReactElement,
  type ReactNode,
  type HTMLAttributes,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { positionTooltip, type TooltipPosition } from './tooltip-position.ts';
import { shouldDismissOnBlur } from './tooltip-state.ts';

const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

interface TooltipProps {
  children: ReactElement;
  content: ReactNode;
  className?: string;
  preferredSide?: 'above' | 'below';
  asChild?: boolean;
}

/**
 * Content must be non-interactive. The tooltip itself is hoverable so the
 * pointer can travel from its trigger to the portal without dismissing it.
 */
export default function Tooltip({
  children,
  content,
  className = '',
  preferredSide = 'above',
  asChild = false,
}: TooltipProps) {
  const id = useId();
  const descriptionId = `${id}-description`;
  const tooltipId = `${id}-tooltip`;
  const triggerRef = useRef<HTMLElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchPointer = useRef(false);
  const pointerOverTooltip = useRef(false);
  const [open, setOpen] = useState(false);
  const [touchOpen, setTouchOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition | null>(null);
  const originalProps = children.props as HTMLAttributes<HTMLElement> & {
    'aria-describedby'?: string;
    ref?: Ref<HTMLElement>;
  };
  const setTriggerRef = (node: HTMLElement | null) => {
    triggerRef.current = node;
    const ref = originalProps.ref;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };
  const triggerHandlers = {
    onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
      originalProps.onPointerEnter?.(event);
      if (event.pointerType !== 'touch') {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        setOpen(true);
      }
    },
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      originalProps.onPointerDown?.(event);
      touchPointer.current = event.pointerType === 'touch';
    },
    onPointerCancel: (event: React.PointerEvent<HTMLElement>) => {
      originalProps.onPointerCancel?.(event);
      if (event.pointerType === 'touch') touchPointer.current = false;
    },
    onPointerLeave: (event: React.PointerEvent<HTMLElement>) => {
      originalProps.onPointerLeave?.(event);
      schedulePointerDismiss();
    },
    onFocus: (event: React.FocusEvent<HTMLElement>) => {
      originalProps.onFocus?.(event);
      if (!touchPointer.current) setOpen(true);
    },
    onBlur: (event: React.FocusEvent<HTMLElement>) => {
      originalProps.onBlur?.(event);
      if (
        shouldDismissOnBlur(
          event.currentTarget.contains(event.relatedTarget as Node | null),
        )
      ) {
        dismiss();
      }
    },
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      const touchActivation =
        touchPointer.current ||
        ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch');
      if (touchActivation) {
        touchPointer.current = false;
        if (touchOpen) {
          originalProps.onClick?.(event);
          setTouchOpen(false);
          setOpen(false);
        } else {
          // On touch, the first tap reveals details. A second tap performs the
          // trigger's normal action (for example, following a wiki link).
          event.preventDefault();
          setTouchOpen(true);
          setOpen(true);
        }
        return;
      }
      originalProps.onClick?.(event);
    },
  };
  const describedTrigger = isValidElement(children)
    ? cloneElement(children, asChild ? {
        ...triggerHandlers,
        ref: setTriggerRef,
        'aria-describedby': [originalProps['aria-describedby'], open ? tooltipId : descriptionId]
          .filter(Boolean)
          .join(' '),
      } as never : {
        'aria-describedby': [originalProps['aria-describedby'], open ? tooltipId : descriptionId]
          .filter(Boolean)
          .join(' '),
      } as never)
    : children;

  const dismiss = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    pointerOverTooltip.current = false;
    setOpen(false);
    setTouchOpen(false);
  }, []);

  const schedulePointerDismiss = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      if (
        !touchOpen &&
        !pointerOverTooltip.current &&
        !triggerRef.current?.contains(document.activeElement)
      ) {
        dismiss();
      }
    }, 120);
  }, [dismiss, touchOpen]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current?.getBoundingClientRect();
    const tooltip = tooltipRef.current?.getBoundingClientRect();
    if (!trigger || !tooltip) return;
    setPosition(
      positionTooltip({
        trigger,
        tooltip,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        preferredSide,
      }),
    );
  }, [preferredSide]);

  useIsomorphicLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition, content]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !tooltipRef.current?.contains(target)) {
        dismiss();
      }
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && tooltipRef.current?.contains(target)) return;
      // Page/ancestor scroll moves the trigger; keep the tooltip open and
      // reposition it. Scrolling inside the portal is intentionally ignored.
      updatePosition();
    };
    const onResize = () => updatePosition();
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('blur', dismiss);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', dismiss);
    };
  }, [open, dismiss, updatePosition]);

  const tooltip =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            className={`fixed z-[100] max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-auto rounded-md border border-ink-600 bg-ink-950/95 p-2 text-left text-[11px] leading-snug text-zinc-300 shadow-xl ${className}`}
            style={{
              left: position?.left ?? 8,
              top: position?.top ?? 8,
              visibility: position ? 'visible' : 'hidden',
              pointerEvents: 'auto',
            }}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') {
                if (closeTimer.current) clearTimeout(closeTimer.current);
                pointerOverTooltip.current = true;
              }
            }}
            onPointerLeave={() => {
              pointerOverTooltip.current = false;
              schedulePointerDismiss();
            }}
          >
            {content}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {asChild ? describedTrigger : <span className="inline-flex"
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') {
            if (closeTimer.current) clearTimeout(closeTimer.current);
            setOpen(true);
          }
        }}
        onPointerDown={(event) => {
          touchPointer.current = event.pointerType === 'touch';
        }}
        onPointerCancel={(event) => {
          if (event.pointerType === 'touch') touchPointer.current = false;
        }}
        onPointerLeave={() => {
          schedulePointerDismiss();
        }}
        onFocus={() => {
          if (!touchPointer.current) setOpen(true);
        }}
        onBlur={(event) => {
          if (
            shouldDismissOnBlur(
              event.currentTarget.contains(event.relatedTarget as Node | null),
            )
          ) {
            dismiss();
          }
        }}
        onClick={(event) => {
          const touchActivation =
            touchPointer.current ||
            ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch');
          if (touchActivation) {
            touchPointer.current = false;
            if (touchOpen) {
              setTouchOpen(false);
              setOpen(false);
            } else {
              event.preventDefault();
              setTouchOpen(true);
              setOpen(true);
            }
          }
        }} ref={(node) => { triggerRef.current = node?.firstElementChild as HTMLElement | null; }}>{describedTrigger}</span>}
      {tooltip}
      <span id={descriptionId} className="sr-only">
        Additional details are available on hover, focus, or tap.
      </span>
    </>
  );
}
