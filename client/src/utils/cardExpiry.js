import { useEffect, useState } from 'react';

const cutoff = (card) => card.expires_on
  ? Date.parse(card.expires_on + 'T00:00:00+08:00')
  : Infinity;

export function useCardExpiry(cards, keepExpired = false) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer;
    function schedule() {
      window.clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const next = cards.reduce((earliest, card) => {
        const expiry = cutoff(card);
        return expiry > time ? Math.min(earliest, expiry) : earliest;
      }, Infinity);
      if (Number.isFinite(next)) {
        timer = window.setTimeout(schedule, Math.min(next - time, 2147483647));
      }
    }
    schedule();
    window.addEventListener('focus', schedule);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', schedule);
    };
  }, [cards]);

  return cards.flatMap((card) => {
    if (card.status !== 'expired' && cutoff(card) > now) return [card];
    return keepExpired ? [{ ...card, status: 'expired' }] : [];
  });
}
