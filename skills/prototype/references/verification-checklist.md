# Verification checklist

Run on an iOS Simulator or a real iPhone, opened **from the home screen icon**, not in a Safari tab.

Adding to the home screen: Safari → ••• → Share → More → Add to Home Screen → keep "Open as Web App" on.

1. **Top is sharp.** The title and logo at the top of each screen are not blurred. **Real phone only**: the iOS 26.2 simulator did not show the blur even when the fix was removed, so a sharp simulator screenshot is not evidence.
2. **Bar stays.** Moving between screens does not redraw or flash the top bar. To measure it, record the screen while switching and compare the bar region across frames.
3. **Nothing is cut off.** The first row under the bar and the last control above the home indicator are fully visible.
4. **Back to list works.** The link in the bottom-left corner returns to the launcher.
5. **Fresh files.** After a change and a re-wrap, reopening the app shows the change.
6. **Scroll.** In a scrolling screen, content passes under the bar cleanly and the logo stays in the bar.

Report each item as checked on a real phone, checked in the simulator, or not checked. A simulator on one iOS version does not prove another version.
