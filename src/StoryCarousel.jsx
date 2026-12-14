import { useCallback, useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight, Pause, Play } from "@phosphor-icons/react";

const ROTATION_MS = 5000;

function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

export function StoryCarousel({ items, isEn, children }) {
  const single = useMedia("(max-width: 740px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const pageSize = single ? 1 : 2;
  const count = Math.ceil(items.length / pageSize);
  const section = useRef(null);
  const viewport = useRef(null);
  const swipe = useRef(null);
  const [position, setPosition] = useState({ index: 0, pageSize });
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [touching, setTouching] = useState(false);
  const [visible, setVisible] = useState(false);
  const page = Math.floor(position.index / pageSize);
  // When the layout changes keep the first visible tool, not the previous page number.
  if (position.pageSize !== pageSize) setPosition({ index: page * pageSize, pageSize });
  const enabled = !reduced && !paused && count > 1;
  const running = enabled && visible && !hovered && !focused && !playing && !touching;

  useEffect(() => {
    const target = viewport.current;
    let inView = !window.IntersectionObserver;
    const update = () => setVisible(inView && !document.hidden);
    const observer = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.25;
      update();
    }, { threshold: 0.25 });
    observer?.observe(target);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const move = useCallback((step) => {
    if (count < 2) return;
    const next = (page + step + count) % count;
    viewport.current.querySelector("audio")?.pause();
    setPosition({ index: next * pageSize, from: page, direction: Math.sign(step), pageSize });
  }, [count, page, pageSize]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => move(1), ROTATION_MS);
    return () => clearTimeout(timer);
  }, [running, move]);

  function startSwipe(event) {
    if (event.pointerType === "mouse" || count < 2) return;
    if (!event.isPrimary) {
      swipe.current = null;
      return;
    }
    swipe.current = { x: event.clientX, y: event.clientY };
    setTouching(true);
  }
  function endSwipe(event) {
    const start = swipe.current;
    swipe.current = null;
    setTouching(false);
    if (!start || event.type === "pointercancel") return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.4) {
      move(dx < 0 ? 1 : -1);
    }
  }

  function onKeyDown(event) {
    if (event.key === "Tab") setFocused(true);
    if (count < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    section.current.querySelector(step > 0 ? ".story-next" : ".story-previous").focus({ preventScroll: true });
    move(step);
  }

  const pages = Array.from({ length: count }, (_, index) => items.slice(index * pageSize, (index + 1) * pageSize));
  const animate = !reduced && position.direction != null;
  return <section ref={section} id="examples" className="landing-product-stories"
    aria-label={isEn ? "Tool previews" : "工具体验示例"} aria-roledescription={count > 1 ? (isEn ? "carousel" : "轮播") : undefined}
    onFocus={e => setFocused(e.target.matches(":focus-visible"))}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
    onKeyDown={onKeyDown}>
    <header>
      <h2>{isEn ? "Demos" : "使用演示"}</h2>
      {count > 1 && <div className="story-controls">
        <button type="button" className="story-previous" aria-label={isEn ? "Previous examples" : "上一组工具"} onClick={() => move(-1)}><CaretLeft size={16} /></button>
        {pages.map((group, index) => <button type="button" key={group[0].slug} className="story-dot"
          aria-current={index === page ? "true" : undefined}
          aria-label={isEn ? `Show group ${index + 1}` : `查看第 ${index + 1} 组工具`}
          onClick={() => { if (page !== index) move(index - page); }} />)}
        <button type="button" className="story-next" aria-label={isEn ? "Next examples" : "下一组工具"} onClick={() => move(1)}><CaretRight size={16} /></button>
        {!reduced && <button type="button" className="story-play"
          aria-label={paused ? (isEn ? "Resume slideshow" : "继续轮播") : (isEn ? "Pause slideshow" : "暂停轮播")}
          onClick={() => { setFocused(false); setPaused(value => !value); }}>
          {paused ? <Play size={14} weight="fill" /> : <Pause size={14} weight="fill" />}
        </button>}
      </div>}
    </header>
    <div className="story-viewport" ref={viewport} data-direction={position.direction}
      aria-live={running ? "off" : "polite"}
      onPointerEnter={e => { if (e.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={startSwipe} onPointerUp={endSwipe} onPointerCancel={endSwipe}
      onPlayCapture={() => setPlaying(true)} onPauseCapture={() => setPlaying(false)}
      onEndedCapture={() => setPlaying(false)} onErrorCapture={e => { if (e.target.tagName === "AUDIO") setPlaying(false); }}>
      {pages.map((group, index) => <div key={group[0].slug}
        className="story-page" role="group" inert={page !== index}
        aria-label={isEn ? `Page ${index + 1} of ${count}` : `第 ${index + 1} 组，共 ${count} 组`}
        data-motion={animate ? (index === page ? "in" : index === position.from ? "out" : undefined) : undefined}>
        {group.map(children)}
      </div>)}
    </div>
  </section>;
}
