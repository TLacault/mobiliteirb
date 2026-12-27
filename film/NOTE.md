# Sillage, launch film (v2)

`final.mp4`, 32.4 s, 1920x1080, 30 fps, French voiceover. The master (44 MB) stays out of git; the repo has a lighter copy, [`.github/readme/sillage.mp4`](../.github/readme/sillage.mp4). Editable source: `index.html` (timing, camera, text), `world.js` (sea, land, page) and `places.js` (the four cities). The first version, with Barcelona, is kept locally in `v1/`.

## The idea
**The wake is the CO₂.** *Sillage* means wake. A white bead travels over a green globe made of real computed water. The heavier the trip, the bigger the waves. It only works for this name and this logo.

## Beats
| s | what happens | what it buys |
|---|---|---|
| 0-3.1 | « Votre mobilité laisse du CO₂ dans son sillage. » written on the water, the bead carves its wake above it | the viewer gets the metaphor, and the name as a plain expression |
| 3.1-11.5 | the globe turns: New York 1 030 kg, Tokyo 1 813 kg, Sydney 3 076 kg | the wish to go, and the weight that grows with it |
| 11.5-15 | Rome by plane, 203 kg | a destination where there is a choice |
| 15-16.4 | time runs backwards, the sea goes flat | the question: and by train? |
| 16.4-18.7 | the train leaves a hairline, 4,4 kg (the point of the film) | the gap needs no comment |
| 18.7-23.4 | the app's transport picker: click plane, waves; click TGV, calm | the product does this |
| 23.4-26.2 | the PDF report sails away | it ends in the student's file |
| 26.2-32.4 | the globe becomes the logo, « Préparer. Peser. Alléger. » | the name, and the three things the film has just shown |

## Real and illustrative
- Real: all figures and durations, one way from Bordeaux for one person (the app's own API), the picker's content, the PDF (made by `backend/exports/pdf.js`).
- The voice rounds: "une tonne" is 1 030 kg, "presque deux" is 1 813 kg, "trois" is 3 076 kg, "deux cents kilos" is 203 kg.
- Every figure starts from Bordeaux. The globe turning from one city to the next is a change of view, not a trip.
- Rebuilt for the film: the picker is redrawn larger than in the app, same rows and icons. The cities are simplified models, not to scale.
- Illustrative: the traveller "Camille Roux" and the "Semestre à Rome" trip. The sea reacting to clicks is the film's image, not an app feature.
- Wave height grows with the kilos but is not to scale.
- Coastlines: Natural Earth 1:50m, public domain. Voice: ElevenLabs, "Charlotte". Music and sounds: computed by `tools/sound.py`, no samples.

## Checks on `final.mp4`
- G0 PASS: 32.40 s, 1920x1080, 30 fps, 972 frames, audio present.
- G1, G4 by eye on the sheets: the city numbers, the picker and the slogan are readable; one subject per frame.
- G2 PASS: no run of more than 3 flat frames.
- G3 PASS: end hold 0.00 s (it ends on the ripple), final shot 4.33 s = 13 %. The film is one continuous shot; the logo scene was marked by hand for this measure.
- G5 PASS: every rule of `lint.mjs`.
- Motion 4.6/255, inside the human band. The 11 rendered parts join without a visible jump.
- Sound: -14.0 LUFS, true peak -1.0 dBFS. A Whisper transcript of the mix returned every line. Nobody has listened to it yet.

## Frames
Sentence on the water under the wake. The globe from far away. Manhattan and the Statue of Liberty, a wave at the quay. Mount Fuji behind a torii. The Opera House and the bridge, the biggest wave. Europe, the plane trip lifting the land. 203 kg. The count falling as time rewinds. 4,4 kg beside a hairline. The picker sliding in. Plane chosen, sea rough. TGV chosen, sea flat. The PDF sailing. The page tiny from above. The globe. The logo, a ripple, three words.

## Could be better
- The number shows 4,4 kg and the PDF 4,44 kg: same value, rounded differently, as in the app.
- At the end of each city the wave brushes the "kg"; the number stays readable.
- No subtitles, and no vertical version for social networks.

## Rebuild
From the repo root. Needs the `motionmaxxing` skill (its `runtime/` is copied to `film/runtime/`, not committed).
```bash
film/tools/sheet.sh "2.8,5.3,10.7"     # stills, a few seconds
S=~/.claude/skills/motionmaxxing/scripts V=film/audio/vo
# voice, only if vo.txt changes (needs ELEVENLABS_API_KEY)
python3 $S/voice.py vo --force --script film/vo.txt --voice XB0fDUnXU5powFXDhCwa --stability .45 --style .15 --speed .96 --out film/audio/vo.mp3
python3 $S/voice.py split --vo film/audio/vo.mp3 --lines film/audio/vo.lines.json --out film/audio/vo
uv run --no-project --python 3.13 --with numpy,scipy python film/tools/sound.py film/audio/bed.wav
python3 $S/mix.py --duration 32.4 --vo $V/line01.wav@0.32 --vo $V/line02.wav@3.97 --vo $V/line03.wav@6.67 --vo $V/line04.wav@9.37 --vo $V/line05.wav@12.32 --vo $V/line06.wav@17.05 --vo $V/line07.wav@19.27 --vo $V/line08.wav@23.72 --vo $V/line09.wav@27.92 --vo $V/line10.wav@29.07 --music film/audio/bed.wav --music-gain -7 --duck-db 7 --lufs -14 --tp -1 --out film/audio/mix.wav
film/tools/final.sh                    # full render, several minutes
```
