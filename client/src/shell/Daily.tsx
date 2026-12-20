import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ALL_CARDS } from '../../../server/src/domains/tarot/cards';
import { unifiedApi } from '../../../shared/action-client';
import { Mark, illustrations } from './AtlasArt';

export function Daily({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const client = useQueryClient();
  const now = new Date();
  const dateKey = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const queryKey = ['daily', dateKey];
  const info = useQuery({ queryKey, queryFn: () => unifiedApi.tarot_getDaily({ dateKey }) });
  const reveal = useMutation({
    mutationFn: async () => {
      if (!info.data) throw new Error('请稍后再试');
      const { cardId, reversed } = info.data;
      return unifiedApi.tarot_revealDaily({ dateKey, cardId, reversed });
    },
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const card = ALL_CARDS.find(c => c.id === info.data?.cardId);
  const shown = info.data?.revealed || reveal.isSuccess;
  return <dialog aria-labelledby="daily-label" className="atlas-dialog" ref={dialog} onCancel={close}
    onClick={e => { if (e.target === dialog.current) close(); }}>
    <div>
      <button className="atlas-close" type="button" onClick={close} aria-label="关闭今日一牌"><Mark name="close"/></button>
      <img width="64" height="64" src={illustrations.daily} alt=""/>
      <p id="daily-label">今日一牌 · {dateKey}</p>
      {info.isPending ? <p role="status">正在取牌…</p> : info.isError || !card ? <>
        <p role="alert">今日一牌读取失败</p><button type="button" onClick={() => info.refetch()}>重新读取</button>
      </> : shown ? <div className="atlas-daily-result" aria-live="polite">
        <h2>{card.name} · {info.data.reversed ? '逆位' : '正位'}</h2>
        <p>{card.keywords.join(' · ')}</p><p>{info.data.reversed ? card.reversed : card.upright}</p>
      </div> : <>
        <h2>今天，留意什么？</h2>
        <button type="button" disabled={reveal.isPending} onClick={() => reveal.mutate()}>{reveal.isPending ? '正在翻开…' : '翻开今日一牌'}</button>
        {reveal.isError && <p role="alert">{reveal.error.message}</p>}
      </>}
    </div>
  </dialog>;
}
