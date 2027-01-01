'use client';

import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import {
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from 'react-aria-components';
import { Button } from '@/ui/components/atoms/Button';
import { MobileNavLink } from '@/ui/components/atoms/MobileNavLink';
import { AccountButton } from '@/ui/components/molecules/AccountButton';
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
export function MobileMenu({ isSignedIn }: { isSignedIn: boolean }) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const closeMenu = () => setIsOpen(false);

    const desktop = window.matchMedia(DESKTOP);
    desktop.addEventListener('change', closeMenu);

    // Back changes the page but not this layout, so the menu would stay open on top.
    window.addEventListener('popstate', closeMenu);

    return () => {
      desktop.removeEventListener('change', closeMenu);
      window.removeEventListener('popstate', closeMenu);
    };
  }, [isOpen]);

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        variant="quiet"
        aria-label="Menu"
        className={`${iconButton} md:hidden`}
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
                        <MobileNavLink
                          href={href}
                          Icon={Icon}
                          onNavigate={close}
                        >
                          {label}
                        </MobileNavLink>
                      </li>
                    ))}
                  </ul>
                </nav>
                {/* Settings/profile goes here too, pinned to the bottom (mt-auto). */}
                <div className="mt-auto shrink-0 border-t border-neutral-200 p-4">
                  <AccountButton
                    isSignedIn={isSignedIn}
                    className="h-12 w-full"
                  />
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
