set -e

run () {
  ffmpeg -i $1.mp4 $1.mp3
}

cd res
run r0
run r1
run r2
run r3
run r4
