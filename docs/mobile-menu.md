# The Mobile Menu: How It Works

A guide to read next to
[PR #28](https://github.com/philiplane5000/recipe-cart-next/pull/28). It explains the
HTML behind the menu, what JavaScript does to open and close it, and which
accessibility rules each piece serves.

The HTML, timings and event order below were recorded from a production build in
desktop Chrome. Statements about React Aria come from reading the installed source.
**No screen reader was used**, so anything about what one announces still needs the
device checklist in the PR.

**Short on time?** Read §1, §3 and §7.

---

## 1. The whole thing in one minute

The menu is a **modal dialog that contains navigation links**. "Modal" is a promise:
while it's open, the rest of the page is out of reach for everyone. That takes five
jobs, and a modal that skips one is broken for somebody.

| Job                                    | How it's done here                                            | Who is stuck without it        |
| -------------------------------------- | ------------------------------------------------------------- | ------------------------------ |
| Say what it is                         | `role="dialog"`, named by its "Menu" heading                  | Screen reader users            |
| Move focus in, and keep it in          | `focus()` on open, plus a Tab key handler                     | Keyboard users                 |
| Turn off the page behind it            | The `inert` attribute on everything else                      | Screen reader and voice users  |
| Offer a way out                        | Close button, Escape, and every link                          | Everyone, keyboard users first |
| Put focus back where it was afterwards | `focus()` on the hamburger, once the dialog has left the page | Keyboard and screen reader     |

One boolean, `isOpen`, drives all of it. We own that boolean, and React Aria does the
five jobs whenever it changes.

---

## 2. Reading the PR in order

| Read                                                                                                                                         | What to notice                                                           | Section |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------- |
| [`navLinks.ts`](../src/ui/navLinks.ts)                                                                                                       | One list of links feeds both the desktop header and the menu             | §8      |
| [`MainNavigation.tsx`](../src/ui/components/organisms/MainNavigation.tsx)                                                                    | Desktop links and hamburger are both rendered, and CSS shows one of them | §8      |
| [`MobileMenu.tsx`](../src/ui/components/organisms/MobileMenu.tsx)                                                                            | The dialog. Most of this guide is about this file                        | §3–§7   |
| [`NavLink.tsx`](../src/ui/components/atoms/NavLink.tsx), [`MobileNavLink.tsx`](../src/ui/components/atoms/MobileNavLink.tsx)                 | `aria-current="page"` marks the current page                             | §8      |
| [`navLink.variants.ts`](../src/ui/variants/navLink.variants.ts), [`mobileNavLink.variants.ts`](../src/ui/variants/mobileNavLink.variants.ts) | The current page gets a line as well as a color                          | §8      |
| [`create/page.tsx`](../src/app/create/page.tsx)                                                                                              | Its own page title, so screen readers have something to announce         | §8      |
| [`FooterLink.tsx`](../src/ui/components/atoms/FooterLink.tsx), [`Copyright.tsx`](../src/ui/components/molecules/Copyright.tsx)               | Text dark enough to pass AA                                              | §9      |

The deleted files, `SearchBar.tsx` and `AccountButton.tsx`, were controls that did
nothing. A button that does nothing is an accessibility problem too: a screen reader
user has to stop and try it to find that out. (Today's `AccountButton.tsx` is a new one,
added later. It signs people in and out.)

---

## 3. The HTML

I removed the class names and icon shapes, and shortened the generated ids.

### Closed

```html
<header>
  <nav aria-label="Main">
    <a href="/">Recipe Cart</a>
    <!-- the desktop links are here too, hidden by CSS on phones -->
    <button
      type="button"
      id="menu-button"
      aria-label="Menu"
      aria-expanded="false"
    >
      <svg aria-hidden="true"></svg>
    </button>
  </nav>
</header>
<main>…</main>
<footer>…</footer>
```

The dialog **isn't hidden, it doesn't exist**. Nothing can be tabbed to or read out by
mistake, because nothing is there.

### Open

```html
<header inert>
  <nav aria-label="Main">
    …
    <button
      id="menu-button"
      aria-label="Menu"
      aria-expanded="true"
      aria-controls="menu-dialog"
    >
      …
    </button>
  </nav>
</header>
<main inert>…</main>
<footer inert>…</footer>

<!-- added to the end of <body> -->
<div>
  <!-- ModalOverlay: covers the screen -->
  <div>
    <!-- Modal: the part that slides -->
    <section
      role="dialog"
      id="menu-dialog"
      aria-labelledby="menu-title"
      tabindex="-1"
    >
      <h2 id="menu-title">Menu</h2>
      <button type="button" aria-label="Close menu">
        <svg aria-hidden="true"></svg>
      </button>
      <nav aria-label="Main">
        <ul role="list">
          <li><a href="/" aria-current="page">Recipes</a></li>
          <li><a href="/create">Create</a></li>
        </ul>
      </nav>
      <!-- or "Sign out", if you're signed in -->
      <form action="/auth/login">
        <input type="hidden" name="returnTo" value="/" />
        <button type="submit">Sign in</button>
      </form>
    </section>
  </div>
</div>
```

### What each attribute is for

| Attribute                      | What it tells the browser                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `role="dialog"`                | "This is a dialog", replacing whatever `<section>` would have meant                             |
| `aria-labelledby="menu-title"` | "Its name is the text of that heading", so the visible and the spoken name can't drift apart    |
| `tabindex="-1"`                | "JavaScript may focus this, but Tab skips it." A `<section>` can't take focus at all without it |
| `inert`                        | "Nothing in here can be focused, clicked or read by assistive technology"                       |
| `aria-expanded`                | Whether the thing this button controls is open                                                  |
| `aria-controls`                | Which element that is. It's only set while the dialog exists, so it never points at nothing     |
| `aria-label="Menu"`            | A name for a button that only has a picture in it                                               |
| `aria-hidden="true"` on icons  | "Decoration, skip it"                                                                           |
| `aria-current="page"`          | "You are here"                                                                                  |

### What assistive technology gets

Browsers turn the DOM into a second tree, the **accessibility tree**, and that is what
screen readers use. This is Chrome's entire tree while the menu is open:

```text
dialog "Menu"
  heading "Menu" level 2
  button "Close menu"
  navigation "Main"
    list
      listitem
        link "Recipes"
      listitem
        link "Create"
  form
    button "Sign in"
```

The header, ten recipes and the footer are still in the DOM, but `inert` has taken
them out of this tree.

---

## 4. The state

### Our code

Everything we wrote ourselves to manage state:

```tsx
const [isOpen, setIsOpen] = useState(false);

useEffect(() => {
  if (!isOpen) return;
  const closeMenu = () => setIsOpen(false);

  const desktop = window.matchMedia(DESKTOP);
  desktop.addEventListener('change', closeMenu);
  window.addEventListener('popstate', closeMenu);

  return () => {
    desktop.removeEventListener('change', closeMenu);
    window.removeEventListener('popstate', closeMenu);
  };
}, [isOpen]);

<DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
```

`DialogTrigger` could keep this boolean by itself. We hold it because two things React
Aria doesn't know about also need to close the menu: a resize to the desktop layout,
and the Back button. The two listeners only exist while the menu is open.

### Three states, not two

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: press the hamburger
    Open --> Closing: Close, Escape, a link, Back or a resize
    Closing --> Closed: the slide-out has finished
```

|                             | Closed   | Open          | Closing (about 0.3s)                 |
| --------------------------- | -------- | ------------- | ------------------------------------ |
| `isOpen`                    | `false`  | `true`        | `false`                              |
| Dialog in the DOM           | No       | Yes           | **Yes**, with `data-exiting`         |
| Hamburger's `aria-expanded` | `false`  | `true`        | `false`                              |
| Page behind is `inert`      | No       | Yes           | No                                   |
| Page scroll is locked       | No       | Yes           | No                                   |
| Where focus is              | Anywhere | In the dialog | In the dialog, then on the hamburger |

"Closing" exists because removing the dialog straight away would leave nothing to
animate. React Aria keeps it in the DOM until its CSS transitions finish.

### How the pieces find each other

Nothing in `MobileMenu.tsx` connects the hamburger to the dialog, or the heading to
`aria-labelledby`. React **context** does it: a parent offers values, and children
further down pick them up.

- **`DialogTrigger`** gives the hamburger `Button` its press handler, `aria-expanded` and
  `aria-controls`, and gives the dialog a matching `id`.
- **`Dialog`** offers props by slot name. `<Heading slot="title">` receives the `id`
  that `aria-labelledby` points to. `<Button slot="close">` receives a handler that
  closes the menu.
- **`Dialog`** also passes `close` to its children, which is how each link gets it.

So the `slot` names matter: remove `slot="close"` and that button does nothing.

---

## 5. Opening, step by step

Recorded by focusing the hamburger and pressing Enter.

1. **The press.** React Aria listens to pointer, keyboard and click events, and turns
   them into one "press". The keyboard press counts when the key comes up. A mouse or
   finger press counts on release, and sliding off first cancels it. A bare click, which
   is what many assistive tools send, works too.
2. **The state changes.** The press calls `setIsOpen(true)` and React renders again.
3. **The dialog is added** to the end of `<body>` with React's `createPortal`. Living
   there keeps it out of the `<header>`, which is about to be turned off.
   React Aria also notes which element has focus now: the hamburger.
4. **Scrolling is locked** with `overflow: hidden` on `<html>`. iPhones ignore that in
   several cases, so there React Aria also blocks touch scrolling outside scrollable areas.
5. **Focus moves to the dialog itself**, the `<section tabindex="-1">`. Landing on the
   container is meant to make a screen reader say its name and role first.
6. **Everything else becomes `inert`.** Anything added to the page while the menu is
   open is made inert as well.
7. **The slide runs.** The panel starts with `data-entering`, which places it off
   screen. Removing that attribute lets the CSS transition bring it in, in 0.3s.
8. **Half a second later, the dialog is blurred and focused again.** According to a
   comment in the source, VoiceOver on iOS otherwise doesn't move to a new dialog. This
   is the kind of fix you'd be unlikely to find without testing on a real phone.

Steps 2 to 6 took about 10 milliseconds.

### While it's open: two separate locks

This is the part people most often mix up.

| Lock           | Stops                                          | How                                                                                             |
| -------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Focus trap** | The **Tab key** leaving the dialog             | A `keydown` listener finds the next tabbable element, and wraps from the last back to the first |
| **`inert`**    | A **screen reader** or a tap reaching the page | The browser removes that content from the accessibility tree, focus and clicks                  |

A screen reader's reading position is separate from keyboard focus. Swiping in
VoiceOver never presses Tab, so a focus trap alone would let it wander into the page
behind. That's why a modal needs both.

In my recording, Tab went: dialog → Close menu → Recipes → Create → Sign in → Close menu.

**Isn't a focus trap a WCAG failure?** The rule is
[2.1.2 No Keyboard Trap](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html),
and it's about traps you can't get out of. W3C says holding focus in one part of the
page doesn't fail "as long as the user knows how to 'untrap' the focus". Escape and a
visible Close button do that.

---

## 6. Closing

Every route ends in the same place, `setIsOpen(false)`:

| You…                      | What runs                                                   | Written by        |
| ------------------------- | ----------------------------------------------------------- | ----------------- |
| Press Close               | The handler from `slot="close"`                             | React Aria        |
| Press Escape              | A `keydown` handler on the panel, if this is the top dialog | React Aria        |
| Choose a link             | `onNavigate={close}`, then Next.js changes the page         | Us, using `close` |
| Go back                   | The `popstate` listener                                     | Us                |
| Widen the window to 768px | The `matchMedia` listener                                   | Us                |

**Why `onNavigate` and not `onClick`?** Next.js calls it only for a real page change in
this tab. Cmd-click opens a new tab, so the menu stays open, which is what you'd want.

**What about "Sign in" and "Sign out"?** They load a whole new page, so the menu goes away
with the old one.

**Why does Back need code?** The header is in the shared layout, which Next.js keeps in
place between pages. Without the listener, the page would change behind an open menu.

Then, in order:

1. The hamburger goes back to `aria-expanded="false"`, `inert` comes off the page and
   scrolling is unlocked. This happens immediately, not after the animation.
2. The panel gets `data-exiting` and slides out.
3. When the transition ends, the dialog is removed from the DOM.
4. Focus had been inside it, so the browser drops focus to `<body>`. React Aria sees
   that and focuses the element it noted in step 3 of opening: the hamburger.

Step 4 only runs if focus really was lost. If your code has moved it somewhere on
purpose, React Aria leaves it alone.

**The exception is a resize.** The hamburger is hidden on desktop, so it can't take
focus. The next Tab lands on the "Recipe Cart" link instead.

**With reduced motion on,** there's no transition to wait for, so the dialog is removed
at once and the rest is the same.

---

## 7. The same menu without React

This is the clearest way to see what the library does for you. Save it as a `.html`
file, open it, and use only your keyboard.

```html
<!doctype html>
<html lang="en">
  <title>A modal menu in plain JavaScript</title>
  <style>
    .overlay {
      position: fixed;
      inset: 0;
      background: white;
    }
  </style>

  <button id="trigger" aria-label="Menu" aria-expanded="false">☰</button>
  <main><a href="#page">A link in the page</a></main>

  <template id="menu">
    <div class="overlay">
      <section role="dialog" aria-labelledby="title" tabindex="-1">
        <h2 id="title">Menu</h2>
        <button class="close" aria-label="Close menu">✕</button>
        <nav aria-label="Main">
          <a href="#recipes">Recipes</a>
          <a href="#create">Create</a>
        </nav>
      </section>
    </div>
  </template>

  <script>
    const trigger = document.querySelector('#trigger');
    const template = document.querySelector('#menu');
    let overlay = null;

    function open() {
      // 1. Put the dialog at the end of <body>.
      overlay = template.content.firstElementChild.cloneNode(true);
      document.body.append(overlay);

      // 2. Turn off everything else, and stop the page scrolling.
      for (const el of document.body.children) el.inert = el !== overlay;
      document.documentElement.style.overflow = 'hidden';

      // 3. Tell assistive technology, then move focus into the dialog.
      trigger.setAttribute('aria-expanded', 'true');
      const dialog = overlay.querySelector('[role=dialog]');
      dialog.addEventListener('keydown', onKeyDown);
      overlay.querySelector('.close').addEventListener('click', close);
      dialog.focus();
    }

    function close() {
      // Undo all of it. The trigger can't take focus until it stops being inert.
      overlay.remove();
      overlay = null;
      for (const el of document.body.children) el.inert = false;
      document.documentElement.style.overflow = '';
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') close();
      if (event.key !== 'Tab') return;

      // Wrap around at either end, so Tab never leaves the dialog.
      const items = [...this.querySelectorAll('a[href], button')];
      const [first, last] = [items[0], items.at(-1)];
      const focused = document.activeElement;
      if (event.shiftKey && (focused === first || focused === this)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && focused === last) {
        event.preventDefault();
        first.focus();
      }
    }

    trigger.addEventListener('click', open);
  </script>
</html>
```

It's a teaching version. It leaves out what makes React Aria worth using: the exit
animation, scroll locking on iPhones, content added while it's open, dialogs inside
dialogs, and the VoiceOver fix.

### What about the built-in `<dialog>`?

The browser has a modal too: `<dialog>`, opened with `showModal()`. I ran a small one in
Chrome to compare:

|                           | `<dialog>` with `showModal()`         | React Aria                    |
| ------------------------- | ------------------------------------- | ----------------------------- |
| Role                      | Built in                              | `role="dialog"`               |
| Page behind is off        | Built in                              | `inert`                       |
| Escape and focus return   | Built in                              | JavaScript                    |
| First focus               | The first button, "Close"             | The dialog itself             |
| Page behind still scrolls | **Yes**, you have to lock it yourself | No                            |
| Slide-out animation       | Needs newer CSS                       | Waits for your CSS transition |

`<dialog>` is a good choice, and a sensible default in a project without a library. This
project already uses React Aria for everything interactive, so its modal fits better.

---

## 8. The rest of the navigation

**Hiding the right links.** Desktop links are `hidden md:flex` and the hamburger is
`md:hidden`. Both use `display: none`, which removes an element from the screen, the Tab
order and the accessibility tree together. Moving it off screen or using `opacity: 0`
would only hide it from people who can see.

**It's not an ARIA menu.** We call it a menu, but `role="menu"` is for application menus
like File and Edit, and promises arrow-key behavior. W3C's
[own navigation example](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/)
avoids it because site navigation "does not provide the complex functionality that
assistive technologies expect". Links in a `<nav>` are right.

**Two navs, one name.** The header and the dialog each have `<nav aria-label="Main">`.
Normally two landmarks shouldn't share a name, but the header is `inert` whenever the
dialog is open, so only one is ever exposed.

**The current page** is marked three ways: `aria-current="page"` for screen readers,
color, and a line for anyone who can't tell the colors apart. The line is a border
because Windows High Contrast mode throws away background colors but keeps borders.

**Changing page.** Next.js changes pages without a full load, so a screen reader gets no
"new page" signal. Next.js makes up for it by announcing the page title. `/create` used
to have the same title as the home page, which is why it's now "New Recipe".

**Motion.** The transition classes start with `motion-safe:`, so people who ask their
device for less motion get no slide at all.

---

## 9. WCAG map

Levels are from [WCAG 2.2](https://www.w3.org/TR/WCAG22/). "Scripted" means an automated
browser check in desktop Chrome, and "Device" means it's on the PR's checklist.

| Criterion                              | Level | What meets it here                                                   | Checked          |
| -------------------------------------- | ----- | -------------------------------------------------------------------- | ---------------- |
| 1.1.1 Non-text Content                 | A     | Icon buttons have names, and the icons are hidden                    | Scripted, Device |
| 1.3.1 Info and Relationships           | A     | Real dialog, heading, `<nav>`, list and `aria-current`               | Scripted, Device |
| 1.4.1 Use of Color                     | A     | The current page has a line as well as a color                       | Device           |
| 1.4.3 Contrast (Minimum)               | AA    | Menu links 12.87:1, current page 5.08:1, footer 5.66:1 (needs 4.5:1) | Calculated       |
| 1.4.4 Resize Text, 1.4.12 Text Spacing | AA    | Rows grow, and the list scrolls                                      | Scripted, Device |
| 1.4.10 Reflow                          | AA    | No sideways scrolling at 320px                                       | Scripted         |
| 1.4.11 Non-text Contrast               | AA    | Icons at least 8.63:1, current-page line 5.57:1 (needs 3:1)          | Calculated       |
| 2.1.1 Keyboard                         | A     | Everything works with Tab, Enter, Space and Escape                   | Scripted, Device |
| 2.1.2 No Keyboard Trap                 | A     | Escape and Close always get you out                                  | Scripted, Device |
| 2.4.2 Page Titled                      | A     | `/create` has its own title                                          | Scripted, Device |
| 2.4.3 Focus Order                      | A     | Into the dialog on open, back to the hamburger on close              | Scripted, Device |
| 2.4.7 Focus Visible                    | AA    | 2px outline on every link and icon button in the nav                 | Device           |
| 2.5.2 Pointer Cancellation             | A     | Acts on release, and sliding off cancels                             | Scripted, Device |
| 2.5.8 Target Size (Minimum)            | AA    | Icon buttons are 44px, "Sign in" 48px and rows 64px (needs 24px)     | Device           |
| 4.1.2 Name, Role, Value                | A     | `role`, names and `aria-expanded` are all exposed                    | Scripted, Device |
| 2.3.3 Animation from Interactions      | AAA   | No slide with reduced motion                                         | Scripted, Device |

Focus returning to the trigger isn't written in WCAG word for word. It's part of W3C's
[dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), and it's a common
way to satisfy 2.4.3. For studying, keep the two apart: **WCAG is the standard, and the
pattern is advice on how to meet it.**

---

## 10. Where this differs from the textbook

**There's no `aria-modal="true"`.** W3C's dialog pattern asks for it, so give that as the
textbook answer. React Aria leaves it out on purpose because of a
[Safari bug](https://bugs.webkit.org/show_bug.cgi?id=211934), and turns the page off with
`inert` instead. The attribute only _says_ the rest is off limits, while `inert` makes it
true. Setting `aria-modal` without really blocking the page is the dangerous mix.

**There's no `aria-haspopup="dialog"`.** It would be valid. React Aria skips it because,
according to its source, screen readers often announce it as a menu whatever its value.

**First focus is on the dialog, not the Close button.** The pattern says focus
"generally" goes to the first focusable element, and allows a static element with
`tabindex="-1"` at the start of the content. Ours goes on the container itself, which is
React Aria's default.

**That first focus has no visible outline.** The dialog has `outline-none`. That's common,
because the container isn't something you can operate and a ring around the whole screen
says little. A strict reviewer could still raise it under 2.4.7. One Tab brings the
outline back.

**`role="list"` is only here for consistency.** Safari can stop announcing a list once its
bullets are removed, so every list in this project sets the role. Safari
[makes an exception inside `<nav>`](https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html),
which is where this one is, so it would work without it.

### Known limits

- **Without JavaScript, the hamburger does nothing.** The button is in the server's HTML,
  but opening it needs React. On a phone, only the "Recipe Cart" link would work.
- **There's no skip link.** 2.4.1 Bypass Blocks can be met with landmarks and headings,
  which the site has. With more header links, a "Skip to content" link would be worth it.
- **Automated checks only catch some problems.** axe found nothing in the open menu, and
  that isn't the same as someone using it with VoiceOver.

---

## 11. See it for yourself

Run `npm run dev`, open <http://localhost:3000> in Chrome, and make the window narrower
than 768px.

**Watch focus move.** Paste this into the console, then open the menu, press Tab a few
times and press Escape:

```js
document.addEventListener('focusin', (event) => console.log(event.target));
```

**See what's turned off.** With the menu open:

```js
[...document.body.children].filter((el) => el.inert);
```

**Break it on purpose.** With the menu open, turn the page back on:

```js
document.querySelector('main').inert = false;
```

Nothing looks different, but in the accessibility tree every recipe is back. To see the
tree, open the Elements panel, then its Accessibility tab, and turn on the full-page tree.
This is the bug that a sighted tester never notices.

**Catch the "closing" state.** Slow the animation to 10% in the Animations panel, press
Escape, and look for `data-exiting` in the Elements panel.

**Try other settings.** The Rendering panel can emulate `prefers-reduced-motion` and
`forced-colors`.

### Where the internals live

All paths are under `node_modules/`. The files are compiled, but the comments are intact
and worth reading.

| File                                                    | What it does                                        |
| ------------------------------------------------------- | --------------------------------------------------- |
| `react-aria-components/dist/private/Dialog.mjs`         | `DialogTrigger`, `Dialog` and the slots             |
| `react-aria-components/dist/private/Modal.mjs`          | Adding, animating and removing the overlay          |
| `react-aria/dist/private/dialog/useDialog.mjs`          | First focus, the VoiceOver fix, why no `aria-modal` |
| `react-aria/dist/private/focus/FocusScope.mjs`          | The focus trap and returning focus                  |
| `react-aria/dist/private/overlays/ariaHideOutside.mjs`  | Setting `inert`                                     |
| `react-aria/dist/private/overlays/usePreventScroll.mjs` | Scroll locking, with a long note on iPhones         |
| `react-aria/dist/private/overlays/useOverlay.mjs`       | Escape                                              |
| `react-aria/dist/private/utils/animation.mjs`           | Waiting for the transition                          |

---

## 12. Check your understanding

<details>
<summary>1. Why does a modal need both a focus trap and <code>inert</code>?</summary>

The trap controls the Tab key. `inert` controls what assistive technology and taps can
reach. A screen reader can move through a page without moving keyboard focus.

</details>

<details>
<summary>2. The dialog has <code>tabindex="-1"</code>. What would <code>0</code> change?</summary>

Tab would stop on the dialog container as well, an extra stop that does nothing. With `-1`
only JavaScript can focus it.

</details>

<details>
<summary>3. Why is <code>aria-expanded</code> on the hamburger and not on the dialog?</summary>

It describes the control's state. The user is on the button when they need to know whether
pressing it will open or close something.

</details>

<details>
<summary>4. A focus trap keeps focus inside. Why isn't that a 2.1.2 failure?</summary>

2.1.2 fails when you can't leave using the keyboard. Escape and the Close button both let
you out.

</details>

<details>
<summary>5. A developer adds <code>aria-modal="true"</code> but no <code>inert</code> and no focus trap. Who is affected?</summary>

Keyboard users can Tab into the page behind the dialog, where they can't see focus. Some
screen readers will hide the page and others won't, so what users get is unpredictable.

</details>

<details>
<summary>6. The menu closes because the window got wider. Why doesn't focus return to the hamburger?</summary>

It's `display: none` at that width, and hidden elements can't take focus.

</details>

<details>
<summary>7. Why not hide the closed menu with <code>opacity: 0</code>?</summary>

Its links would still be in the Tab order and the accessibility tree. Keyboard users would
land on things they can't see.

</details>

<details>
<summary>8. Why must the page stop being <code>inert</code> before focus goes back to the hamburger?</summary>

The hamburger is inside the `inert` header, and `focus()` does nothing on an inert element.

</details>

---

## Further reading

- [W3C: Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [W3C: Understanding No Keyboard Trap](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html)
- [MDN: `inert`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert)
- [MDN: `<dialog>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)
- [React Aria: Modal](https://react-aria.adobe.com/Modal)
