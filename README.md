# Body Parts Sandbox

A friendly, silly 3D sandbox game for the browser. Barnaby the head has lost his body, and he starts stuck on top of the playground slide in Tumbleweed Park. Roll, hop and jump around the playground and the park, find his five missing body parts, and build him a body again.

It is plain browser JavaScript with Three.js. There is no build step. Open the site and play.

- Live site: https://body-parts-sandbox-tkzz1r-preview.freebuff.site
- Works on an Android phone in Chrome, in portrait or landscape.
- Works with touch, a Bluetooth controller (Gamepad API) or a keyboard.

## What to do

1. Roll down the slide.
2. Find the 5 body parts: Torso, Left Arm, Right Arm, Left Leg, Right Leg.
3. Each part floats above a gold ring with a light beam. The arrow in the HUD points to the next part and shows the distance.
4. Roll up to a part and press Grab (or tap GRAB).
5. Each part attaches to Barnaby: 6/6 body parts makes him whole again. Then keep exploring the park.

Where the parts hide (hints for the stuck):

- Torso: in the sandbox, inside the playground.
- Left Arm: on the bench inside the playground, near the gate.
- Right Arm: on the big rock on the far side of the pond, east along the path.
- Left Leg: at the foot of the big oak tree, south-west along the cross path.
- Right Leg: on the picnic table in the north grove.

## Controls

| Action | Touch (Android) | Bluetooth controller | Keyboard |
| --- | --- | --- | --- |
| Roll / move | On-screen stick (bottom left) | Left stick or D-pad | WASD or arrow keys |
| Jump | JUMP button | A / Cross | Space, Enter or J |
| Grab / pick up | GRAB button | X / Square (B and Y also work) | E or F |
| Pause / resume | Pause button (top right) | Start | P or Esc |
| Start game | Tap "TAP TO PLAY" | A / Cross (press any button first if the controller is not detected yet) | Enter, Space or click |

Touch controls only show on touch devices. Touch and controller work at the same time. If the light beam or ring shows a part, roll up to it and press Grab.

## Run it locally

The game is static files, but browsers block ES modules on `file://`, so serve the folder with any small web server:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Project layout

- `index.html`, `style.css`: page shell, start/pause/win screens, HUD, touch controls.
- `js/main.js`: game loop, physics, third-person camera, pickups, HUD, sound.
- `js/world.js`: the playground and park (slide, swings, climbing arch, sandbox, benches, fences, paths, trees, pond, picnic table), colliders, ground surfaces and the hidden parts.
- `js/player.js`: Barnaby's head, his attachable body parts and the floating pickup models.
- `js/input.js`: keyboard, touch stick/buttons and Gamepad API input.
- Three.js r170 (MIT license) is loaded from the jsDelivr CDN through the import map in `index.html`.
- `site/worker.js`, `deploy.json`: tiny static-site worker and manifest for the cloud host. `dist/` is generated from the files above and holds the deployed copy.

## Ideas for later

More areas (a market, a beach, a museum of lost things) and more parts (hat, glasses, cape) fit the same pattern: add a part definition and a hidden spot in `js/world.js`, and a model in `js/player.js`.

## Credits

Made with Three.js (https://threejs.org). All models, textures and sounds are made in code.
