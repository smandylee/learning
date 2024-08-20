set -e

if [ $# -eq 1 ]; then
  echo "Error: expect 1 argument of video filename"
fi

in="$1"

mkdir -p clip

ffmpeg -i "$in" "res/clip/%03d.png"
