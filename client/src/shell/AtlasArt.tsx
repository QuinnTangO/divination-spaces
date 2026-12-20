import moon from './art/moon.svg';
import ridge from './art/ridge.svg';
import daily from './art/daily.svg';
import tarot from './art/tarot.svg';
import liuyao from './art/liuyao.svg';
import qizheng from './art/qizheng.svg';

export const illustrations = { moon, ridge, daily, tarot, liuyao, qizheng };

const marks = {
  home: <path d="M12 21Q8 17 1 19V5Q7 3 12 7Q17 3 23 5V19Q16 17 12 21ZM12 7V21M5 9L9 10M19 9L15 10" />,
  tarot: <><g transform="rotate(12 12 12)"><rect x="6" y="2" rx="2.4" width="13" height="20"/><path d="m12.5 7 1.5 4 3 1-3 1-1.5 4-1.5-4-3-1 3-1Z"/></g><path d="M4 4 1 5l3 16 3-1"/></>,
  liuyao: <path strokeWidth="2.15" strokeLinecap="butt" d="M2 3H22M2 6.6H22M2 10.2H10M14 10.2H22M2 13.8H22M2 17.4H10M14 17.4H22M2 21H22"/>,
  qizheng: <><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="13" ry="4.5" transform="rotate(-32 12 12)"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="5" r="1.5"/></>,
  settings: <><path d="M3 6H8M12 6H21M3 12H15M19 12H21M3 18H10M14 18H21"/><circle cx="10" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="12" cy="18" r="2"/></>,
  brand: <><circle cx="12" cy="12" r="11" strokeWidth="0.8"/><path d="M13.7 4A8 8 0 1 0 20 14A8 8 0 0 1 13.7 4M16 4.5l1 3.3 3.3 1.1L17 10l-1 3.4-1-3.4-3.5-1.1L15 7.8Z" fill="currentColor" stroke="none"/></>,
  arrow: <path d="M4 12H20M13 5L20 12L13 19"/>,
  time: <><path d="M3 12a9 9 0 1 0 2-6M2 3v5h5"/><path d="M12 7v5l4 3"/></>,
  close: <path d="M6 6l12 12M6 18 18 6"/>,
};
export function Mark({ name, size = 22 }: { name: keyof typeof marks; size?: number }) {
  return <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{marks[name]}</svg>;
}
