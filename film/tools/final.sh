#!/bin/bash
# rendu final : morceaux de 3 s, trois à la fois (plus sature la mémoire), recollés, puis le son.
# un morceau raté n'efface pas les autres : relancer avec le même dossier. final.sh [dossier]
cd "$(dirname "$0")/.." || exit 1
export D=${1:-$(mktemp -d)} S=~/.claude/skills/motionmaxxing/scripts CHROME_PATH=$PWD/tools/chrome-gpu.sh
mkdir -p "$D"; echo "morceaux dans $D"
part() {
  [ -s "$D/p$1.mp4" ] && return
  for try in 1 2; do
    node $S/render.mjs index.html "$D/tmp$1.mp4" --from "$1" --to "$2" --shutter 180 --subframes 8 --grain 0.03 --crf 17 > "$D/$1.log" 2>&1 &&
      mv "$D/tmp$1.mp4.events.json" "$D/events.json" && mv "$D/tmp$1.mp4" "$D/p$1.mp4" && return
  done
  tail -3 "$D/$1.log"; return 1
}
export -f part
T=(0 3 6 9 12 15 18 21 24 27 30 32.4)
for i in $(seq 0 10); do echo "${T[i]} ${T[i+1]}"; done | xargs -P3 -L1 bash -c 'part $0 $1' || exit 1
for i in $(seq 0 10); do echo "file '$D/p${T[i]}.mp4'"; done > "$D/list"
ffmpeg -v error -y -f concat -safe 0 -i "$D/list" -i audio/mix.wav -c:v copy -c:a aac -b:a 256k -movflags +faststart final.mp4 || exit 1
cp "$D/events.json" final.mp4.events.json
ffprobe -v error -count_packets -show_entries stream=codec_name,nb_read_packets,duration -of csv final.mp4
