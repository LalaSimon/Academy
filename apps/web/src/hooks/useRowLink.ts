import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Klik w dowolne miejsce wiersza tabeli otwiera szczegóły. Wiersz musi też mieć
 * zwykły link w środku: dla klawiatury i otwierania w nowej karcie.
 */
export function useRowLink() {
  const navigate = useNavigate();
  return (to: string) => (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    // Zdarzenia z portali (np. lista Selecta) też tu docierają, choć są poza wierszem
    if (!e.currentTarget.contains(target) || target.closest('a, button')) return;
    navigate(to);
  };
}
