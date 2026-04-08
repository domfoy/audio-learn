# Create silence

```sh
ffmpeg -f lavfi -i anullsrc=r=16000:cl=mono -t 1 "input/silence.wav"
```

# Extract + normalize audio

```sh
ffmpeg -i /home/qp/dev/audio-learn/input/movie.avi -vn \
  -ac 1 -ar 16000 \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11,afftdn" \
  /home/qp/dev/audio-learn/input/audio.wav
```