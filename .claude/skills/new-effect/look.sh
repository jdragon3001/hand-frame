#!/bin/zsh
# Everything worth looking at in one picture: .claude/skills/new-effect/look.sh <id> [out folder]
# Row 1: steady pane in the dim kitchen, the bright bedroom, real fingers. Row 2: twist at both ends, loud music. Row 3: a moment later, thumbnail size, and the plain neighbour (duotone).
cd "$(dirname "$0")/../../.." || exit 1; id=$1; o=${2:-out/new/$id}; mkdir -p $o; S=(node tools/shot.mjs $id --at 1.5)
B=(--t 9); [ -f footage/real/second.mp4 ] && B=(--clip footage/real/second.mp4 $B); # a second, bright clip of yours, when you have one
 A='{"beat":1,"bass":0.8,"mid":0.5,"high":0.4,"level":0.7}'
{ $S --fixed --cost --out $o/1 & $S --fixed $B --out $o/2 & $S --out $o/3 & $S --fixed --twist=-0.75 --out $o/4 & $S --fixed --twist=0.75 $B --out $o/5 & $S --fixed --audio $A --out $o/6 & node tools/shot.mjs $id --at 2.6 --fixed --out $o/7 & $S --thumb --out $o/8 & node tools/shot.mjs duotone --at 1.5 --fixed --cost --out $o/9 & wait; } > $o/log.txt 2>&1
grep -iE "error|ms" $o/log.txt | grep -v 404 | sort -u; f=(); for i in 1 2 3 4 5 6 7 8 9; do n=$id; [ $i = 9 ] && n=duotone; f+=(-i $o/$i/$n-0.jpg); done
ffmpeg -nostdin -v error -y $f -filter_complex "$(for i in 0 1 2 3 4 5 6 7 8; do echo -n "[$i]scale=640:360,setsar=1[v$i];"; done)[v0][v1][v2][v3][v4][v5][v6][v7][v8]xstack=9:layout=0_0|640_0|1280_0|0_360|640_360|1280_360|0_720|640_720|1280_720" -frames:v 1 $o/all.jpg && echo "$o/all.jpg"
