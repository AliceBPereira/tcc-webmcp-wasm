import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '../lib/cn';
import { LocalMcpPopup, LocalMcpTriggerButton } from './LocalMcpPopup';

const NAV_ITEMS = [
  { to: '/', label: 'Tic-Tac-Toe', end: true },
  { to: '/chess', label: 'Chess' },
  { to: '/slides', label: 'Slides TCC' },
];

export function AppNav() {
  const [isMcpOpen, setIsMcpOpen] = useState(false);

  return (
    <>
      <nav className="app-nav flex flex-wrap items-center justify-center gap-2" aria-label="Game navigation">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'paper-choice paper-tab min-h-11 min-w-[9.5rem] px-4 py-3 text-center text-[0.72rem] font-semibold uppercase tracking-[0.14em]',
                isActive && 'paper-choice--active paper-tab--active',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}

        <LocalMcpTriggerButton onOpen={() => setIsMcpOpen(true)} />
      </nav>

      <LocalMcpPopup isOpen={isMcpOpen} onClose={() => setIsMcpOpen(false)} />
    </>
  );
}
