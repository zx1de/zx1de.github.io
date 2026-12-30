# PROJECT BHARAT | Game Design Document v0.1
Phase 1 · Planning only · Koi build ya performance test nahi hua.

## 1. Vision aur decisions
Fixed: Windows PC, third-person single-player crime drama, fictional modern Nayapur, sirf Arjun Rathore playable. Character switching nahi. Original content only. Zero upgrade budget. Bina approval software download/install nahi. Neeche ke naye creative details draft hain.

## 2. Player experience
Gali pehchaano → logon se kaam lo → paidal ya gaadi se route chuno → mushkil faisla lo → paise, bharosa aur police attention mein badlav dekho. Player bina minimap ke bhi landmarks se raasta seekh sake.

## 3. Arjun identity sheet
Draft: 29, garage mechanic aur former breakdown driver. Shaant, kaam mein precise, par doston ke liye jaldi risk leta hai. Lamba oval chehra, gehri brown aankhein, baayi eyebrow mein chhota gap, wavy short hair, trimmed beard. Faded indigo work shirt, grey trousers; alternate cream kurta. Front, profile aur three-quarter reference approve karke face proportions lock karna. Outfit ke saath face nahi badlega. Movement pehle, facial acting baad mein.

## 4. Story aur pehli mission (Phase 7)
‘Do Parchiyan’: ek hi gaadi ki do towing receipts, ek hi waqt par shehar ke opposite ends se. Dono par Arjun ke band ho chuke garage ki mohar hai. Market printer Meher se duplicate slip lo, railway yard ke register se match karo, phir decide karo: union ko abhi batao ya pehle purane dost ko safai ka mauka do. Pehle option se union ka bharosa, doosre se dost ka lead. Dono se agla clue milega. Side jobs: night breakdowns aur vendor deliveries.

Meher: “Time dekh. Dono jagah tu tha?” Arjun: “Main toh us din garage ki chaabi lauta raha tha.”

## 5. Nayapur layout
North: Luxury Residential → Modern Business District. Centre: Old Nayapur → Local Market → Downtown. West: Residential → Dense Residential. South: Railway → Industrial → Highway and Transport. Railway line ke upar flyover market ko industrial belt se jodega.

First block: Local Market ki Peepal Gali. West garage, beech mein T-junction, north chai stall aur east mein shuttered print shop. Phase 4 mein bilingual signs, auto stand, overhead wires, faded road markings aur distant station ambience. Pehle sirf exterior.

## 6. Prototype P01 — garage se chai tak
40 × 40 m flat test scene, plain blocks se T-junction. Arjun ka temporary human-scale model. WASD walk, Shift run, mouse orbit, R reset. Camera wall ke paas andar aaye. Garage se stall tak jaao, shop ke kone se mudo, wapas aao. No NPC, car, mission, combat, final art ya audio.

Pass: 3 round trips bina stuck hue; diagonal speed boost nahi; walls solid; camera wall ke paar nahi; reset reliable. 960 × 540 par 60 sec ke 3 runs mein har run ka average target 30 FPS, visible freezes bhi note karo. Yeh target hai, result nahi. Fail: blank scene compare karo, resolution aur visible objects ek-ek karke badlo, phir repeat. Stable hone tak expansion rokna.

## 7. Systems backlog
- Phase 5: ek original hatchback. Enter/exit safe space, accelerate, brake, reverse, steer, follow camera, collision aur damage. Left-hand lanes par turns test. Stable hone par sedan, SUV, two-wheelers, auto, bus, truck aur police vehicles.
- Phase 6: 3 pedestrians, 2 same-model traffic cars. Lane points, signal stop, spacing, turning, crossing par brake. Baad mein shopkeepers, vendors, workers, guards, drivers, passengers aur police; routines aur selected interiors.
- Phase 7: punch, block, dodge, hit reaction, basic health aur enemy response. Witness report → patrol investigate → chase → last seen area search → clear. Baad mein escalating alert levels, vehicle pursuits, aim, shoot aur reload.
- Phase 8: health UI, pause/settings, map, objectives, save/load, day/night, rain aur wet roads. Later: original street voices, engines aur rights-cleared radio.
- Phase 9–10: districts ek-ek karke add karo. Har change ke baad same route test; final profiling aur bug fixes.

## 8. Technical design outline (Phase 2)
P01 implementation note: browser 3D prototype, Three.js r160 (MIT, vendored) + plain ES modules, low-poly procedural geometry, shadows off. Run karke test karna baaki hai. Files: `index.html`, `src/main.js`, `src/world.js`, `src/player.js`, `src/controls.js`. Godot 4 Compatibility candidate abhi bhi open hai.

Candidate: Godot 4 Compatibility + GDScript. Windows driver aur OpenGL 3.3 editor support unverified. i5-11400F, GT 610, 8 GB RAM, 256 GB SSD. Start: single light, shadows off, simple collision, shared materials, small textures. Baad mein sirf nearby blocks load karna.

Proposed folders (abhi create nahi kiye): `characters/arjun/`, `vehicles/`, `environments/nayapur/`, `materials/`, `textures/`, `animations/`, `audio/`, `ui/`, `scripts/`, `missions/`, `ai/`, `tests/`, `docs/`.

## 9. AI aur asset workflow
Brief → AI concept → human approval → source aur licence record → model cleanup, UV (texture placement), materials, rig (skeleton), animation, collision → engine test. AI image model nahi hai. Har test mein version, settings, expected vs actual, FPS aur issues record karo.

## 10. Open decisions
Driver, dedicated VRAM aur free disk space verify karo. Engine test permission pending. Story, character sheet aur layout draft hain. Next revision mein approved changes aur test results alag log karo.