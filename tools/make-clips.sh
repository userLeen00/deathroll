#!/bin/bash
# Cuts and colour-grades the raw phone videos into short silent loops for the site, plus the real drum sound.
# Run from the project folder: bash tools/make-clips.sh   (raw files are never changed)
R="../../02_Videos/Themes/_TEMPLATE/1_Raw"; O=site/assets/video; mkdir -p $O; L="ffmpeg -v error -y"
# grade: deeper blacks, cold shadows, warm highlights, a little less colour, soft vignette
G="eq=contrast=1.12:brightness=-0.035:saturation=0.86,colorbalance=rs=-.05:bs=.09:rm=.02:bm=-.01:rh=.06:bh=-.05,curves=all='0/0 .22/.14 .6/.62 1/.98',vignette=PI/4.6"
E="-an -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -movflags +faststart"
SLOW="minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:vsbmc=1"
# name, raw file, start, length, speed
clip(){ $L -ss $3 -t $4 -i "$R/$2" -vf "$SLOW,setpts=$5*PTS,fps=30,$G" $E $O/$1.mp4; }
clip lathe IMG_3819.mov 0 2.3 1.8 & clip pit-a IMG_0668.mov 0 3.3 1.6 & clip pit-b IMG_0672.mov 0 2.3 1.8 &
$L -ss 1.2 -t 7.6 -i "$R/IMG_4317.mov" -vf "fps=30,$G" $E $O/spin.mp4 & $L -ss 17 -t 8 -i "$R/IMG_4325.mov" -vf "fps=30,$G" $E $O/box.mp4 & wait
# cage clips: harder, darker, redder. cage = behind the countdown (the leap lands exactly on FIGHT at 3.79 s)
D="eq=contrast=1.22:brightness=-0.07:saturation=0.8,colorbalance=rs=.05:bs=.02:rm=.04:bm=-.03:rh=.05:bh=-.04,curves=all='0/0 .25/.13 .62/.6 1/.97',vignette=PI/3.6"
$L -ss 3.96 -t 6.9 -i "$R/CAGE_leap.mp4" -vf "scale=600:-2:flags=lanczos,unsharp=5:5:.5,$D" $E $O/cage.mp4 & $L -ss 0.4 -t 2.6 -i "$R/PPT_flip.mp4" -vf "$SLOW,setpts=1.8*PTS,fps=30,$D" $E $O/leap.mp4 &
$L -i "$R/PPT_one-hit.mp4" -vf "$SLOW,setpts=3*PTS,fps=30,$D" $E $O/hit.mp4 & wait
for n in cage leap hit lathe pit-a pit-b spin box; do $L -i $O/$n.mp4 -frames:v 1 /tmp/dr-$n.png; cwebp -quiet -q 74 /tmp/dr-$n.png -o $O/$n.webp; rm /tmp/dr-$n.png; done
$L -ss 1.2 -t 7.6 -i "$R/IMG_4317.mov" -vn -af "highpass=f=60,afade=t=in:st=0:d=0.15,afade=t=out:st=6.6:d=1,loudnorm=I=-16:TP=-1.5" -ac 1 -ar 44100 -c:a aac -b:a 96k $O/spin.m4a
$L -ss 20 -t 8 -i "$R/IMG_4325.mov" -vn -af "highpass=f=60,afade=t=in:st=0:d=0.4,afade=t=out:st=6.8:d=1.2,loudnorm=I=-16:TP=-1.5" -ac 1 -ar 44100 -c:a aac -b:a 96k $O/box.m4a
