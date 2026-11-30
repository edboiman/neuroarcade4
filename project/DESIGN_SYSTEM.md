# Neuro Arcade design system

The library behaves like a gallery of illustrated game boxes. A large serif game name anchors the cover. The native picker and Play button provide a direct path to every game. On larger displays the description sits beside the cover.

| Element | Implementation |
|---|---|
| Type | Georgia for display names, bundled Poppins for controls, numbers and rules |
| Shell | Forest-black #101a19, panel #192725, ivory #faf4e6, muted text #b6c5bc |
| Selection | Brass outline, text and native selected states identify the active choice |
| Card faces | Cost and rarity stay in the frame, the central illustration identifies the card, spell windows use a curved silhouette |
| Board pieces | Keep high-contrast numbers, outlines, targets and controls above decorative artwork |
| Motion | Screen shake has a dedicated setting. Reduced motion takes precedence. Battery saver remains available for continuous games |

The shared rules live in css/gallery.css, loaded after the baseline styles. Each game owns its board renderer. Generated art coordinates depend on persistent game and card IDs. Use the existing focus, pause, back and save handlers when adding visual treatments.
