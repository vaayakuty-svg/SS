# കേരളത്തിന്റെ ചരിത്രം — History of Kerala (motion graphics, 10 min)

Article-style motion graphics video in Malayalam, 1920x1080, 25 fps, 10:00, with music only.
Everything is generated in code: the visuals, the text animation and the soundtrack.

- `script.py`: the article (intro, 14 chapters, outro), styles and colour palettes
- `render.py`: frame renderer. 3D: particle globe, wireframe terrain, rotating solids, warp tunnel. 2D: rings, sliding bars, halftone dots
- `music.py`: original synthesized soundtrack (tanpura drone, pads, pentatonic plucks, soft percussion)

## Build

```
apt-get install -y fonts-smc-manjari fonts-noto-core ffmpeg
pip install numpy pillow scipy
python3 music.py
python3 render.py segments 4
cd out && ls seg_*.mp4 | sed "s/^/file '/;s/$/'/" > list.txt
ffmpeg -f concat -safe 0 -i list.txt -i music.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest ../Kerala_History_Motion_Graphics.mp4
```

Preview stills: `python3 render.py preview <segment> <seconds...>`
