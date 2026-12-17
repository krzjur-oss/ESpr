import React, { useLayoutEffect, useRef, useState } from 'react';

interface ScaledA4PreviewStackProps {
  zoom: number;
  children: React.ReactNode;
}

/**
 * Wraps the vertical stack of `.a4-document` sheets so CSS transform scaling
 * (`zoom`) updates the scrollable layout box height accurately without leaving
 * empty voids underneath the last A4 sheet.
 */
export const ScaledA4PreviewStack: React.FC<ScaledA4PreviewStackProps> = ({ zoom, children }) => {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [innerSize, setInnerSize] = useState<{ width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      // Divide by zoom because getBoundingClientRect() returns post-transform bounds,
      // or read scrollWidth/scrollHeight which reflect unscaled layout dimensions.
      const unscaledW = el.offsetWidth || rect.width / Math.max(0.1, zoom);
      const unscaledH = el.scrollHeight || el.offsetHeight || rect.height / Math.max(0.1, zoom);
      if (unscaledW > 0 && unscaledH > 0) {
        setInnerSize((prev) =>
          prev &&
          Math.abs(prev.width - unscaledW) < 1 &&
          Math.abs(prev.height - unscaledH) < 1
            ? prev
            : { width: unscaledW, height: unscaledH }
        );
      }
    };

    update();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, [zoom, children]);

  const outerStyle: React.CSSProperties = innerSize
    ? {
        width: `${Math.ceil(innerSize.width * zoom)}px`,
        height: `${Math.ceil(innerSize.height * zoom)}px`,
      }
    : {
        width: `calc(210mm * ${zoom})`,
      };

  return (
    <div className="w-full overflow-x-auto pb-4 custom-scrollbar">
      <div className="w-fit min-w-full px-2 flex justify-center">
        <div className="relative shrink-0" style={outerStyle}>
          <div
            ref={innerRef}
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              width: '210mm',
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
