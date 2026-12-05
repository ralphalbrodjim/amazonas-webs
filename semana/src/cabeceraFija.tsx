import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";

/** Visible copy of a table header, stuck to the viewport while the page scrolls.
 *  The real header stays in the horizontally scrolling table for column widths and screen readers. */
export function CabeceraFija(props: { scrollRef: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const headRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const head = headRef.current;
    const track = trackRef.current;
    const scroller = props.scrollRef.current ?? (head?.nextElementSibling instanceof HTMLElement ? head.nextElementSibling : null);
    if (!scroller || !head || !track) return;
    const srcTable = scroller.querySelector("table");
    const dstTable = track.querySelector("table");
    if (!srcTable || !dstTable) return;

    const sync = () => {
      const srcCells = [...srcTable.querySelectorAll("thead th")];
      const dstCells = [...dstTable.querySelectorAll("thead th")] as HTMLElement[];
      dstTable.style.width = srcTable.getBoundingClientRect().width + "px";
      srcCells.forEach((cell, index) => {
        const dst = dstCells[index];
        if (!dst) return;
        const width = cell.getBoundingClientRect().width;
        dst.style.width = width + "px";
        dst.style.minWidth = width + "px";
        dst.style.maxWidth = width + "px";
      });
      track.scrollLeft = scroller.scrollLeft;
      scroller.style.marginTop = -head.getBoundingClientRect().height + "px";
    };

    sync();
    const onScroll = () => { track.scrollLeft = scroller.scrollLeft; };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(srcTable);
    window.addEventListener("resize", sync);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", sync);
      observer.disconnect();
      scroller.style.marginTop = "";
    };
  }, [props.scrollRef]);

  return (
    <div className="pin-head" ref={headRef}>
      <div className="pin-track" ref={trackRef} aria-hidden="true">{props.children}</div>
    </div>
  );
}
