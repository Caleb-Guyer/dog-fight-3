# Dog Fight 3

[**Play Dog Fight 3**](https://caleb-guyer.github.io/dog-fight-3/) · [Fight School](https://caleb-guyer.github.io/dog-fight-3/#tutorial) · [Field guide](REFERENCE.md) · [Saves and help](https://caleb-guyer.github.io/dog-fight-3/help.html)

**Version 1.0** · Six dogs, ten stages and three stocks. Hit your rival to build damage. The higher their percentage, the farther they fly. Knock them past the boundary three times to win a standard fight.

**First round?** Try Pip against Brisket in Solo Fight. Tap Attack for a quick combo. When Brisket misses, hold Smash, aim toward him and release. Offstage, steer back, jump and use Up + Special to reach the edge.

## Controls

| Action | Player 1 | Player 2 | Standard gamepad |
| --- | --- | --- | --- |
| Move and aim | W A S D | Arrows | Left stick |
| Jump | Space | Right Shift | A |
| Short hop | E or tap Space | Quote or tap Right Shift | LT or tap A |
| Attack | J | Comma | X |
| Special | K | Period | B |
| Smash | I | N | RT |
| Grab | U | M | Y |
| Shield or air dodge | L | Slash | LB or RB |

Aim and tap Attack for a tilt or an aerial. After a grab, tap Attack to pummel or pick a direction to throw. **Controls** shows your current bindings. Online, each device starts with Player 1’s layout. In a group room, open **Controls** to switch layouts for that room.

## Play together

- [Local versus](https://caleb-guyer.github.io/dog-fight-3/pack.html?local) supports two keyboard layouts, gamepads and CPU seats. Use Button check before a four-player match. Two fighters can pick any of ten arenas. Three or four use the five large stages.
- [Online versus](https://caleb-guyer.github.io/dog-fight-3/pack.html) opens a group room for two to four. Choose a nickname or leave it blank. Create a room, copy the invite, then vote and ready up. Everyone ready starts the fight. A host can also start a ten-second countdown once a rival joins.
- [Duel rules & sets](https://caleb-guyer.github.io/dog-fight-3/#online/duel) is the two-player route. New duel codes start with D and group codes with G. Share the full invite for the simplest join.
- Duel and Group each have eight Quickplay rooms. The search skips full or unreachable hosts. If you get an empty room, you can warm up while you wait. A short disconnect during a fight gives the players a chance to reconnect. If a room code changes hands, your fight stays with its original host. If direct play stalls, Duel and Group automatically try the [Metapage public relay](https://router.metapage.io/). No signup or API key is needed. If the host answered, the code worked. Try another network or switch hosts. Read [what other players can see](https://caleb-guyer.github.io/dog-fight-3/help.html#online) before you connect.

## Play solo

Pip starts **The Last Dispatch**. Clover takes over in Chapter Two. **Lantern Shift** is a side story. In **Arcade Cup**, each fighter has three rivals and a boss. All six fighters and every competitive stage are open from the start.

Pick **Training** to practice against a CPU or work on a specific move. **Stadium** has two events. Race the clock in Bell Break or send a package as far as you can in Parcel Punt.

Your browser keeps progress on this site. Fight Records lists the last 12 completed fights. Full replays and suspended missions need additional browser storage. Private windows, site-data removal and changing devices can leave a save behind. Brackets and winner rotations last in the current tab. [Manage saves](https://caleb-guyer.github.io/dog-fight-3/help.html#saves) before moving to another device.

## Six dogs, three matchups

- **Pip and Brisket** · Tap Jump for a short hop. At high damage, try a charged Haymaker. Look for the coral spark if a hit interrupts the charge. When Brisket misses, Pip can run in with Grass Skid.
- **Noodle and Clover** · Try the far end of Noodle’s lead, then step inside it. Watch for Clover’s disc on the way back. Try getting past it with a roll or a jump.
- **Fern and Otis** · Fern can roll farther on the floor. Otis travels less far and can catch an approach on either side with Double Stamp.

If you tried an older build, repeat the same setup with the same dogs and stage. [Tell us what changed](https://caleb-guyer.github.io/dog-fight-3/help.html#report). The build ID is in **Options**.

### Known issues

- Some networks let you find the host but block the fight. The shared relay has traffic limits and can go offline. Try a different network or have another player host. If the game reports different versions, reload both devices and use a fresh invite.
- An older replay can stop working after a game update. Fight Records still shows the saved scorecard. If storage fills up, keep the tab open and back up your progress before clearing any data.
- Physical gamepads, phone controls and long sessions on low-end hardware still need player tests.

The first fixes after 1.0 will prioritize startup failures, lost saves and interrupted matches. No patch date is scheduled.

## On the tracks

| [Edge Duel](https://caleb-guyer.github.io/dog-fight-3/help.html#edge-duel) | [Four-player local](https://caleb-guyer.github.io/dog-fight-3/pack.html?local) |
| --- | --- |
| ![Brisket hits Pip with Haymaker on the Night Mail](docs/assets/screens/duel.png) | ![Two fights at the opposite edges of Thistle Steps](docs/assets/screens/four.png) |
| **Arcade Cup** | **Lantern Shift** |
| ![Pip faces Noodle in the first round of the Cup](docs/assets/screens/cup.png) | ![Four dogs meet on the station platform at dawn](docs/assets/screens/dawn.png) |

[Watch the five-second play](https://caleb-guyer.github.io/dog-fight-3/help.html#edge-duel). Pip recovers, Brisket parries, then Haymaker takes the stock. Recorded in the local Edge Duel drill using two keyboard layouts.

## Tested setups

These checks used isolated Ubuntu 24.04 runners. Use a desktop keyboard for the fullest tested path.

| Browser | Viewport | Automated checks |
| --- | --- | --- |
| Chrome | 1366 × 768 and 1440 × 900 | Keyboard, tutorial, solo, Cup, Adventure, replays, online rooms and simulated standard controllers |
| Firefox 142.0.1 | 1280 × 720 | Keyboard, solo results, Cup select, local fighter select, Night Mail, online match and rematch with Chrome |
| WebKit 26.0 | 1280 × 720 | Same keyboard and match checks as Firefox. This is a Linux browser engine test. |
| Chrome with touch emulation | 320 × 568, 390 × 844, 667 × 375 and 844 × 390 | Touch controls in both fight screens. The 390 × 844 profile also covered a first fight and a 30-minute session. |

The mixed-browser matches ran through an isolated room server. Home networks, physical controllers, mobile Safari and mobile Chrome still need hands-on tests. Press **P** to pause without leaving fullscreen. The online menu leaves the fight running.

## Run your own copy

[Download 1.0](https://github.com/Caleb-Guyer/dog-fight-3/releases/tag/v1.0.0) · The verified 1.0 build is `66ac24b4`. If you already played that build on this site, the game files and saves are unchanged. The ZIP and its SHA-256 checksum are listed together on the release page.

The game is a static site. Unzip the package and serve the included docs folder. Opening HTML files directly from disk is unsupported. With Python installed, run `python -m http.server 8000 --directory docs --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8000/). Online play still needs internet access. Use HTTPS or localhost for full browser features.

For GitHub Pages, publish the main branch’s **/docs** folder, including its hidden .nojekyll file. Keep every path and filename intact. Edit the readable source in docs. After edits run `npm ci --prefix tools`, `npm run build --prefix tools` and `npm run check --prefix tools` to rebuild and verify the runtime files.

To reproduce the 1.0 download from Git, check out `v1.0.0`, run `npm ci --prefix tools --ignore-scripts` and then `python tools/package.py Dog-Fight-3-v1.0.0.zip` from the repository root. Use Python 3.10 or newer and Node 22 or newer. The packaging script checks runtime files and reads the tracked game paths from a clean checkout. It refuses to replace an existing file.

## Report a problem

Use the [feedback form](https://forms.gle/LtqQXucwcesByaVx6) without signing in. Copy the build number and steps from [Report a problem](https://caleb-guyer.github.io/dog-fight-3/help.html#report) into a written answer. Leave out names, invite codes and saved games.

For a slowdown or failed join, open **Check frame pacing and room joins** in that same section. Start measuring, play in the same tab, then return through **Options**. Check **Include these readings** only if you want the numbers in your report. Closing the tab discards them.
