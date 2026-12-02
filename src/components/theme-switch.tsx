'use client';

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import { Check, Monitor, Moon, Sun } from 'components/icons';
import { applyTheme, readTheme, syncThemeColor, themes, type Theme } from 'lib/theme';

const labels: Record<Theme, string> = { light: 'Light', system: 'System', dark: 'Dark' };
const icons: Record<Theme, () => ReactElement> = { light: Sun, system: Monitor, dark: Moon };

// The document holds the one record of the theme in effect (see `lib/theme.ts`),
// so the switch reads it from there rather than keep a copy.
const watchTheme = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
};

// What the server renders: it cannot know the stored theme, so hydration
// starts from the system one.
const systemTheme = (): Theme => 'system';

// Which icon the button shows follows `data-theme` on <html> (see the
// stylesheet), so it is the right one before this mounts as well.
export function ThemeSwitch() {
  const theme = useSyncExternalStore(watchTheme, readTheme, systemTheme);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Brings what the browser paints around the page in step with a stored choice.
  useEffect(() => {
    syncThemeColor(readTheme());
  }, []);

  // A press anywhere else closes the menu. Escape is handled with the other
  // keys, as it also returns focus to the button.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // Opens onto the theme in effect.
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [open]);

  const close = (toButton: boolean) => {
    setOpen(false);
    if (toButton) buttonRef.current?.focus();
  };

  const choose = (next: Theme) => {
    applyTheme(next);
    close(true);
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }

    // Focus then moves on from the button, the way it would without the menu.
    if (event.key === 'Tab') close(false);

    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    let to: number;
    if (event.key === 'ArrowDown') to = (at + 1) % items.length;
    else if (event.key === 'ArrowUp') to = (at - 1 + items.length) % items.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = items.length - 1;
    else return;

    event.preventDefault();
    items[to]?.focus();
  };

  return (
    <div className="theme-switch" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="theme-switch__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${labels[theme]}`}
        title="Change theme"
        onClick={() => (open ? close(true) : setOpen(true))}
      >
        {themes.map((id) => {
          const Icon = icons[id];
          return (
            <span key={id} className={`theme-switch__icon theme-switch__icon--${id}`}>
              <Icon />
            </span>
          );
        })}
      </button>

      {open ? (
        <div
          ref={menuRef}
          className="theme-switch__menu"
          role="menu"
          aria-label="Theme"
          onKeyDown={onMenuKeyDown}
        >
          {themes.map((id) => {
            const Icon = icons[id];
            const checked = theme === id;
            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                className="theme-switch__option"
                onClick={() => choose(id)}
              >
                <Icon />
                <span>{labels[id]}</span>
                <span className="theme-switch__check">{checked ? <Check /> : null}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
