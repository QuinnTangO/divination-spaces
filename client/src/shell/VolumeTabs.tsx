import { useEffect, useRef, type ReactNode } from 'react';

export type VolumeTabItem<K extends string> = {
  key: K;
  label: string;
  icon: ReactNode;
};

/**
 * 术数内部的顶部卷签栏。
 * 取代原先三个术数各自的 fixed 底栏（含凸起中心键）——
 * 屏幕上只保留底部一层全局书脊架，术数内部改用这条贴在卷首下的顶部栏。
 */
export function VolumeTabs<K extends string>({
  items, active, onChange, volno, maxWidth = 520,
}: {
  items: readonly VolumeTabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  volno?: string;
  /** 与所在卷内容同宽，PC 上居中不拉满整屏 */
  maxWidth?: number;
}) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    const marker = markerRef.current;
    if (!bar || !marker) return;
    const place = (animate: boolean) => {
      const btn = bar.querySelector<HTMLElement>(`[data-tab="${active}"]`);
      if (!btn) return;
      if (!animate) marker.style.transition = 'none';
      marker.style.width = `${btn.offsetWidth - 18}px`;
      marker.style.transform = `translateX(${btn.offsetLeft + 9}px)`;
      if (!animate) requestAnimationFrame(() => { marker.style.transition = ''; });
    };
    place(false);
    // 卷签栏可横滑，激活项滚进视野
    const btn = bar.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [active]);

  return <div className="volume-tabs-wrap">
    <div className="volume-tabs" role="tablist" aria-label="卷内切换" ref={barRef}
      style={{ maxWidth: maxWidth + 'px' }}>
      {volno && <span className="volno" aria-hidden="true">{volno}</span>}
      {items.map(item => <button key={item.key} type="button" role="tab" data-tab={item.key}
        aria-selected={active === item.key} aria-current={active === item.key ? 'page' : undefined}
        className="tab" onClick={() => onChange(item.key)}>
        {item.icon}
        <span>{item.label}</span>
      </button>)}
      <span className="marker" aria-hidden="true" ref={markerRef}/>
    </div>
  </div>;
}
