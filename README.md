# Body Parts Sandbox

A friendly, silly 3D sandbox game for the browser. Barnaby the head starts on top of the playset in Tumbleweed Park, and a big kid kicks him down the long slide. Roll around the playground, over the hill, under the fence, along the dirt road and onto the golf course. Take the tee shot, land in the hole and drop into the Mole Cavern.

This is a test build: there are no body parts to find yet, jump is locked, and the moles only say "later". The areas are built to be rolled around and tested.

It is plain browser JavaScript with Three.js. There is no build step. Open the site and play.

- Live site: https://body-parts-sandbox-tkzz1r-preview.freebuff.site
- Works on an Android phone in Chrome, in portrait or landscape.
- Works with touch, a Bluetooth controller (Gamepad API) or a keyboard.

## What to do

1. Tap to play. The kid shouts "Hyah!" and kicks Barnaby down the long slide.
2. Roll east out of the playground gate, over the hill, to the fence with the gap under it. Roll under the fence.
3. Follow the dirt road. Roll up the ramp and over the creek bridge. The mountain gate on the left is closed and signposted for later.
4. At the golf course, roll to the first tee. The tee man waves you over. Press USE (X on a controller) on the tee: "Foooouuurrr!" Hole in one.
5. Barnaby drops down the hole into the Mole Cavern. Find the mole with the yellow "!" and roll up to him.

Bonks change with the material: metal clanks, wood knocks, plastic tonks, grass thuds, sand is muffled and water splashes.

## Controls

| Action | Touch (Android) | Bluetooth controller | Keyboard |
| --- | --- | --- | --- |
| Roll / move | Left stick | Left stick or D-pad | WASD or arrow keys |
| Look around (camera) | Right look pad | Right stick | J / L turn, I / K tilt |
| Use (tee shot) | USE button | X / Square (B and Y also work) | E or F |
| Jump | JUMP button (locked for now) | A / Cross (locked for now) | Space or Enter (locked for now) |
| Pause / resume | Pause button (top right) | Start | P or Esc |
| Start game | Tap "TAP TO PLAY" | A / Cross | Enter, Space or click |

Movement is relative to where the camera faces. Touch and controller work at the same time. If a controller is paired before the page opens, press A on the start screen.

## Run it locally

The game is static files, but browsers block ES modules on `file://`, so serve the folder with any small web server:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Project layout

- `index.html`, `style.css`: page shell, start/pause screens, HUD, touch controls.
- `js/main.js`: game loop, sphere physics and collisions, orbit camera, prompts, tee shot, cavern fade, bonks.
- `js/world.js`: Tumbleweed Park: playground, playset with roof and long slide, swings, climbing arch, sandbox, benches, fences, paths, trees, pond, picnic table, colliders.
- `js/route.js`: hill, fence gap, dirt road, creek bridge, closed mountain gate, golf course, tee, hole and the tee man.
- `js/cavern.js`: the Mole Cavern, moles (diggers, carriers, wanderers, the foreman with the "!") and closed passages.
- `js/actors.js`: the fat kid, the golfer and the mole models with their poses.
- `js/build.js`: colours, the primitive batcher (`InstancedMesh`), signs and boards.
- `js/player.js`: Barnaby's head.
- `js/input.js`: keyboard, touch sticks/buttons and Gamepad API input.
- `js/audio.js`: bonk, voice and splash sounds made with Web Audio.
- Three.js r170 (MIT license) is loaded from the jsDelivr CDN through the import map in `index.html`.
- `site/worker.js`, `deploy.json`: tiny static-site worker and manifest for the cloud host. `dist/` is generated from the files above and holds the deployed copy.

## Coming later

- Jump unlocks with the first body part (the left arm), deep in the Mountain Mines past the closed gate on the dirt road.
- The left arm pickup, a mole quest and the passages out of the cavern.

## Credits

Made with Three.js (https://threejs.org). All models, textures and sounds are made in code.
