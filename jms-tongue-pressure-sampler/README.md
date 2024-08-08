# jms-tongue-pressure-sampler

Auto process tongue pressure sample data.

## Process Flow

The `res` directory is scanned, file name having the format of `xxx_A4(t).csv` will be processed.

Remark:
`xxx` is the subject code;
`t` is the trial (from 1 to 6).

First 3 sample are used to find the peak value.

Then in the 4th to 6th samples, all periods that are above the 70% threshold are found.

Some samples contains multiple period, the longest period in each sample is taken.

## Directory Structure

```
.
├── README.md
├── res
│   ├── 004_A4(1).csv
│   ├── 004_A4(2).csv
│   ├── 004_A4(3).csv
│   ├── 004_A4(4).csv
│   ├── 004_A4(5).csv
│   ├── 004_A4(6).csv
│   ├── ...
│   ├── 006_A4(1).csv
│   ├── 006_A4(2).csv
│   ├── 006_A4(3).csv
│   ├── 006_A4(4).csv
│   ├── 006_A4(5).csv
│   └── 006_A4(6).csv
├── scan-linux
├── scan-macos
├── scan-win.exe
└── summary.csv
```

## Steps to run the program

1. Create a directory called `res`
2. Put all sample csv files into the `res` directory
3. Run the "scan" program variant for your operating system (OS)
