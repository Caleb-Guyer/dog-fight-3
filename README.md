# Dog Fight 3

[**Play Dog Fight 3**](https://caleb-guyer.github.io/dog-fight-3/) · [Fight School](https://caleb-guyer.github.io/dog-fight-3/#tutorial) · [Field guide](REFERENCE.md) · [Saves and help](https://caleb-guyer.github.io/dog-fight-3/help.html)

Six dogs, ten stages and three stocks. Hit your rival to build damage. The higher their percentage, the farther they fly. Knock them past the boundary three times to win a standard fight.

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

Aim and tap Attack for a tilt or an aerial. After a grab, tap Attack to pummel or pick a direction to throw. **Controls** shows your current bindings. Online, each device uses Player 1.

## Play together

- [Local versus](https://caleb-guyer.github.io/dog-fight-3/pack.html?local) supports two keyboard layouts, gamepads and CPU seats. Use Button check before a four-player match. Two fighters can pick any of ten arenas. Three or four use the five large stages.
- [Online versus](https://caleb-guyer.github.io/dog-fight-3/pack.html) opens a group room for two to four. Choose a nickname or leave it blank. Create a room, copy the invite, then vote and ready up. Everyone ready starts the fight. A host can also start a ten-second countdown once a rival joins.
- [Duel rules & sets](https://caleb-guyer.github.io/dog-fight-3/#online/duel) is the two-player route. New duel codes start with D and group codes with G. Share the full invite for the simplest join.
- Group Quickplay searches eight public rooms. If all are busy, create a friend room or try later. Networks can block connections. Read [what other players can see](https://caleb-guyer.github.io/dog-fight-3/help.html#online) before you connect.

## Play solo

Pip starts **The Last Dispatch**. Clover takes over in Chapter Two. **Lantern Shift** is a side story. In **Arcade Cup**, each fighter has three rivals and a boss. All six fighters and every competitive stage are open from the start.

Your browser keeps progress on this site. Fight Records lists the last 12 completed fights. Full replays and suspended missions need additional browser storage. Private windows, site-data removal and changing devices can leave a save behind. Brackets and winner rotations last in the current tab. [Manage saves](https://caleb-guyer.github.io/dog-fight-3/help.html#saves) before moving to another device.

## Run your own copy

The game is a static site. Unzip the package and serve the included docs folder. With Python installed, run `python -m http.server 8000 --directory docs --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8000/). Online play still needs internet access. Use HTTPS or localhost for full browser features.

For GitHub Pages, publish the main branch’s **/docs** folder, including its hidden .nojekyll file. Keep every path and filename intact. Edit the readable source in docs. After edits run `npm ci --prefix tools`, `npm run build --prefix tools` and `npm run check --prefix tools` to rebuild and verify the runtime files.

## Report a problem

Use [Help](https://caleb-guyer.github.io/dog-fight-3/help.html) for connection advice, credits and a build number. Include your mode, stage and the inputs just before the problem. Leave out names, invite codes and saved games.
