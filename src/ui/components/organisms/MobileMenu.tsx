'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Menu, X } from 'lucide-react';
import {
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from 'react-aria-components';
import { twMerge } from 'tailwind-merge';
import { Button } from '@/ui/components/atoms/Button';
import { NavLink } from '@/ui/components/atoms/NavLink';
import { navLinks } from '@/ui/navLinks';

/** `--breakpoint-md` in globals.css, which Tailwind doesn't expose to JS. */
const DESKTOP = '(min-width: 48rem)';

/**
 * The hamburger and the close icon, which share one spot on screen: a 44px target,
 * pulled outward so the icon itself lines up with the page edge. The `:has`
 * selector is how Button sizes icon-only buttons, so it has to match.
 */
const iconButton =
  '-me-2.5 [&:has(>svg:only-child)]:size-11 data-focus-visible:outline-2 data-focus-visible:outline-cta';

/**
 * The hamburger button and the full-screen menu it opens, for screens below `md`.
 * React Aria handles Escape, the focus trap, scroll locking and returning focus to
 * the hamburger.
 */
export function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);

    const desktop = window.matchMedia(DESKTOP);
    desktop.addEventListener('change', close);

    // Back changes the page but not this layout, so the menu would stay open on top.
    window.addEventListener('popstate', close);

    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('popstate', close);
    };
  }, [isOpen]);

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        variant="quiet"
        aria-label="Menu"
        className={twMerge(iconButton, 'md:hidden')}
      >
        <Menu aria-hidden />
      </Button>
      {/* dvh, not vh: it follows mobile browser toolbars as they show and hide. */}
      <ModalOverlay className="fixed inset-x-0 top-0 z-50 h-dvh overflow-hidden md:hidden">
        <Modal className="bg-surface-raised h-full ease-out data-entering:translate-x-full data-exiting:translate-x-full motion-safe:transition-transform motion-safe:duration-300 rtl:data-entering:-translate-x-full rtl:data-exiting:-translate-x-full">
          <Dialog className="flex h-full flex-col outline-none">
            {({ close }) => (
              <>
                {/* Same height and padding as the site header, so the X lands on
                    the hamburger. */}
                <div className="flex h-20 shrink-0 items-center justify-between px-4">
                  <Heading slot="title" className="text-h5 m-0">
                    Menu
                  </Heading>
                  <Button
                    slot="close"
                    variant="quiet"
                    aria-label="Close menu"
                    className={iconButton}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
                {/* Search goes here. */}
                {/* Only the links scroll, so Close stays in reach. */}
                <nav aria-label="Main" className="min-h-0 overflow-y-auto">
                  <ul
                    role="list"
                    className="divide-y divide-neutral-200 border-y border-neutral-200"
                  >
                    {navLinks.map(({ href, label, Icon }) => (
                      <li key={href}>
                        <NavLink variant="row" href={href} onNavigate={close}>
                          <Icon aria-hidden className="size-6 shrink-0" />
                          <span className="flex-1">{label}</span>
                          <ChevronRight
                            aria-hidden
                            className="size-5 shrink-0 rtl:rotate-180"
                          />
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </nav>
                {/* Settings/profile goes here, pinned to the bottom (mt-auto). */}
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
