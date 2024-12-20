## env setup

### Option 1: use colab to run the python code

You can refer to the `yolo-pose-to-tensorflow.ipynb` file

### Option 2: use local machine to run the python code

This program may invoke yolo cli, so please run it inside a python virtual environment.

You can obtain `pym` - a python virtual environment and package manager from:
https://raw.githubusercontent.com/beenotung/pym/refs/heads/master/pym

Remember to add it to your PATH, e.g.

```bash
mkdir -p ~/local/opt/pym
cd ~/local/opt/pym
wget https://raw.githubusercontent.com/beenotung/pym/refs/heads/master/pym
chmod +x pym
echo 'export PATH="$PATH:~/local/opt/pym"' >> ~/.bashrc
source ~/.bashrc
```

## key steps

1. design database
2. load videos files from web server / local file system
3. split videos for train/val/test (by person, action)
4. sample frames from video (by mid point of timestamp)
5. train model
6. evaluate model
7. repeat step 4-6

## modes

1. bounding box detection
2. keypoints detection
