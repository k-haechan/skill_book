# iOS home-screen web app pitfalls

What the shell does and why. Apple has no public documentation for the top blur. The rules below come from WebKit bug reports, community measurements, and screenshots from one real iPhone. Treat the numbers as measured, not specified.

**The iOS Simulator did not reproduce the blur.** On the iOS 26.2 simulator, a page with `black-translucent`, `viewport-fit=cover`, and no top bar stayed sharp, including content scrolled under the clock. A sharp result in that simulator therefore says nothing about the blur. Check the blur on a real phone.

## 1. The top of the page is blurred

On a real iPhone, a web app opened from the home screen got a system blur over the top of the page. Reports place it on iOS 26 and later, and one community measurement puts it at about 105pt from the top of the screen, past the 62pt status bar. On the phone this was seen on, it softened page titles and a control placed near the top.

What clears it:
- `apple-mobile-web-app-status-bar-style` set to `default`. With `black-translucent` the blur stays.
- An **opaque, fixed, full-width element at the very top of the page**. The shell adds a 44px bar in the page background color.

What did not work when tried:
- Only moving content down below the blur zone. Titles became readable but the band stayed and covered anything that scrolled under it.
- A 16px bar. In one attempt on a real phone the problem was reported again after shrinking the bar from 44px to 16px; the exact cause was not isolated. 44px is the height that was checked.
- A semi-transparent control floating near the top. It was blurred and looked cut off.

## 2. The status bar tag is saved when the icon is added

Changing `apple-mobile-web-app-status-bar-style` has no effect on an icon that is already on the home screen. Delete the icon and add it again. CSS and script changes do not need this.

## 3. The bar must live outside the screens

If each screen is its own HTML file and each one draws the bar, the bar is redrawn on every navigation. The shell makes the launcher page the outer frame: the bar is drawn once there and screens load in an iframe below it.

## 4. Content that scrolls goes under the bar

Anything in a scrolling page passes under the opaque bar. Put the logo inside the bar, not in the scrolling content, or it looks cut off after a small scroll.

## 5. Fixed-size mockups do not fit

A mockup drawn at one size (for example 393×852 with a fake status bar) is cut off or leaves gaps on a real device. The shell removes the fake status bar (`--hide`), makes the fake home indicator invisible while keeping its space (`--css`), sets the page background to the bar color so no bands of another color show beside the scaled frame, and scales the frame element (`--frame`, `--design-width`, `--design-height`) to the space under the bar. `--design-height` is the mockup height minus the fake status bar.

## 6. Phones keep old files

Serve with `Cache-Control: no-store` where the host allows it (the bundled server and the Cloudflare `_headers` file do). GitHub Pages does not allow custom headers, so the shell files carry a version query that changes on every wrap.

## 7. A mockup that scales itself

Some mockups already shrink themselves to the window (for example a script that sets `zoom` on a wrapper when the window is narrower than the design width). The shell scales the frame element as well, so on a narrow phone the two multiply and the screen comes out too small. Look for this before wrapping; if it is there, pass the wrapper that the mockup scales as `--frame`, or override the mockup's scaling with `--css`.

## 8. Desktop and simulator checks miss the blur

A desktop browser shows none of the blur, and neither did the iOS 26.2 simulator (see the top of this page). A headless browser window narrower than about 500px also renders shifted; put the page in an iframe of the phone's size on a wider page to capture it. Use an iOS Simulator, with the page added to the home screen, to check layout, the top bar staying in place, and the back link. Use a real phone for the blur.

## Sources

- WebKit bug 301994 — home-screen web app status bar regression: https://bugs.webkit.org/show_bug.cgi?id=301994
- Community write-up of the WebKit rules and the fixed-bar fix: https://github.com/rexdotsh/ios-pwa-top-blur
- Device test of strip heights and scrolling: https://quran-app.online/en/blog/ios-status-bar-blur
- Apple, Supported Meta Tags (status bar style): https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html
