import { Component, lazy, Suspense, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { SafeAreaTopScrim } from '@hatch/space-sdk/client';
import { illustrations, Mark } from './shell/AtlasArt';
import { ProviderSettings } from './shell/ProviderSettings';
import { BackupSettings } from './shell/BackupSettings';

const Daily = lazy(() => import('./shell/Daily').then(m => ({ default: m.Daily })));
const sections = [
  { id: 'tarot', label: '塔罗', name: '塔罗抽牌', volume: 'I  /  TAROT', note: '按牌位读懂问题的不同侧面',
    View: lazy(() => import('./domains/tarot/App').then(m => ({ default: m.App }))) },
  { id: 'liuyao', label: '六爻', name: '六爻预测', volume: 'II  /  LIU YAO', note: '摇三枚铜钱，查看纳甲卦盘',
    View: lazy(() => import('./domains/liuyao/App').then(m => ({ default: m.App }))) },
  { id: 'qizheng', label: '星盘', name: '七政四余星盘', volume: 'III  /  QI ZHENG', note: '从出生时地，排出本命星盘',
    View: lazy(() => import('./domains/qizheng/App').then(m => ({ default: m.App }))) },
] as const;
type Domain = typeof sections[number]['id'];
type Route = 'home' | Domain | 'settings';
const entries = [{ id: 'home', label: '首页' }, ...sections, { id: 'settings', label: '设置' }] as const;
const domainFor = (key: string | null) => sections.find(item => item.id === key);
const historyKey = 'divination-spaces.recent';
const rememberKey = 'divination-spaces.remember';
function readPreference(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function writePreference(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* Private WebViews can still switch sections for this session. */ }
}
function currentRoute(): Route {
  return entries.find(item => item.id === location.hash.slice(1))?.id ?? 'home';
}

class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="atlas-error" role="alert"><h2>这一页暂时打不开</h2>
      <p>可切换到其他页面，或重新加载应用。</p><button type="button" onClick={() => location.reload()}>重新加载</button></section>;
  }
}

/** 底部书脊架：三卷立在托板线上，当前那本抽出一截。首页/设置只在两端亮符号。 */
function Navigation({ page }: { page: Route }) {
  const onHome = page === 'home';
  return <nav className="atlas-navigation" aria-label="切换术数">
    <a className="rail-end" href="#home" aria-label="典藏首页" aria-current={onHome ? 'page' : undefined}>
      <Mark name="home" size={21}/>
    </a>
    <div className="rail-vols">
      {sections.map(({ id, label }) => <a key={id} className="vol" href={'#' + id}
        aria-current={page === id ? 'page' : undefined}>
        <span className="seal"><Mark name={id} size={16}/></span>
        <span className="lbl">{label}</span>
      </a>)}
    </div>
    <a className="rail-end" href="#settings" aria-label="设置" aria-current={page === 'settings' ? 'page' : undefined}>
      <Mark name="settings" size={21}/>
    </a>
  </nav>;
}

function Home({ last }: { last: Domain | null }) {
  const [dailyOpen, setDailyOpen] = useState(false);
  const previous = domainFor(last);
  return <main className="atlas-home">
    <header className="atlas-sky">
      <div className="atlas-sky-inner">
        <div className="atlas-signature"><Mark name="brand" size={30}/><span>青棠手记</span><small>DIVINATION &nbsp; / &nbsp; ATLAS</small></div>
        <div className="atlas-intro"><h1>星象典藏</h1><p>此刻，你想问些什么？</p></div>
        <img className="atlas-moon" src={illustrations.moon} alt="" />
      </div>
      <img className="atlas-ridge" src={illustrations.ridge} alt="" />
    </header>
    <div className="atlas-book">
      <button type="button" className="atlas-daily" onClick={() => setDailyOpen(true)}>
        <img width="46" height="46" src={illustrations.daily} alt=""/>
        <span><strong>今日一牌</strong><small>翻开今天的塔罗指引</small></span><Mark name="arrow"/>
      </button>
      <h2>选择一门术数<span aria-hidden="true"/><small>三 卷</small></h2>
      <div className="atlas-volumes">
        {sections.map(({ id, name, note, volume }) => <a className={'atlas-volume volume-' + id} key={id} href={'#' + id}>
          <img width="79" height="79" src={illustrations[id]} alt=""/>
          <span><small>{volume}</small><strong>{name}</strong><span>{note}</span></span><Mark name="arrow" size={20}/>
        </a>)}
      </div>
      {previous && <a className="atlas-last" href={'#' + previous.id}><Mark name="time" size={19}/>上次使用 <b>{previous.name}</b></a>}
    </div>
    {dailyOpen && <Suspense fallback={<p role="status" className="atlas-loading">正在准备今日一牌…</p>}><Daily close={() => setDailyOpen(false)}/></Suspense>}
  </main>;
}

export function App() {
  const [page, setPage] = useState(currentRoute);
  const [remember, setRemember] = useState(() => readPreference(rememberKey) !== 'off');
  const [last, setLast] = useState<Domain | null>(() => remember ? domainFor(readPreference(historyKey))?.id ?? null : null);
  const [opened, setOpened] = useState<Set<Route>>(() => new Set([page]));
  useEffect(() => {
    const onHash = () => {
      const route = currentRoute();
      setOpened(visited => visited.has(route) ? visited : new Set([...visited, route]));
      setPage(route);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useLayoutEffect(() => {
    const domain = domainFor(page);
    document.title = domain ? domain.name + ' · 星象典藏' : page === 'settings' ? '设置 · 星象典藏' : '星象典藏';
    if (domain && remember) {
      setLast(domain.id);
      writePreference(historyKey, domain.id);
    }
    window.scrollTo(0, 0);
  }, [page, remember]);

  return <div className="atlas" data-page={page}>
    <SafeAreaTopScrim backgroundColor="#191a30" />
    <Navigation page={page}/>
    {page === 'home' && <SectionBoundary><Home last={last}/></SectionBoundary>}
    {page === 'settings' && <main className="atlas-settings">
      <a href="#home" className="settings-back">‹ 返回首页</a>
      <header className="settings-title"><p>PREFERENCES</p><h1>设置</h1><span>星象典藏 · 本机偏好</span></header>
      <ProviderSettings/>
      <BackupSettings/>
      <section className="settings-block">
        <div className="settings-heading"><h2>使用偏好</h2><span className="settings-kicker">LOCAL</span></div>
        <label className="settings-toggle"><span><b>记住上次使用的术数</b><small>只在此设备保存术数名称，不保存问题内容。</small></span>
          <input type="checkbox" checked={remember} onChange={e => {
            const next = e.target.checked;
            setRemember(next); writePreference(rememberKey, next ? 'on' : 'off');
            if (!next) { setLast(null); writePreference(historyKey, null); }
          }}/></label>
      </section>
      <footer className="settings-footer">星象典藏 · divination-spaces · 仅供自我反思与娱乐参考</footer>
    </main>}
    {/* Keep mutation observers mounted while another section is active. */}
    {sections.map(({ id, View, name }) => opened.has(id) &&
      <div key={id} hidden={page !== id} inert={page !== id} className={'space-panel panel-' + id}>
        <SectionBoundary><Suspense fallback={<div className="atlas-loading" role="status">正在打开{name}…</div>}><View/></Suspense></SectionBoundary>
      </div>)}
  </div>;
}
