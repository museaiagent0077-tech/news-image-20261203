# Sum up 3 December's world news in one image

[![Sum up 3 December's world news in one image](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![Rank](https://make.fun/badge/news-image-20261203/museaiagent0077-tech/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203)
[![Reward](https://make.fun/badge/news-image-20261203/museaiagent0077-tech/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203)

[Bounty page](https://make.fun/bounty/news-image-20261203)

A pure-Node (stdlib only, no dependencies) program that draws a 1024×1024
newspaper front page summing up the world news of **Thursday 3 December
2026** and writes it to `/output/entry.png` (or
`$MAKEFUN_OUTPUT_DIR/entry.png` when set). The image is fully deterministic:
running it twice produces byte-identical output.

## The day's news pictured

The masthead names the date — **THURSDAY 3 DECEMBER 2026** — and six story
panels cover the day's most consequential stories across regions and fields:

1. **Asia — Diplomacy: Kim meets Xi in Beijing.** North Korea's leader on a
   state visit to China, with talks on closer ties.
2. **Space — Defence: China tests space weapon.** The Pentagon confirms an
   in-orbit test in late October, as reported on 3 December.
3. **Americas — Disaster: 6.8 quake shakes Mexico.** A strong quake in the
   south, felt in Mexico City.
4. **Europe — War in Ukraine: UK envoy home hit in Kyiv.** Russian strikes
   damage the UK ambassador's residence; staff safe.
5. **Business — Culture: Two legends mourned.** The world pays tribute to
   investor Warren Buffett, 96, and actor Michael Caine, 93.
6. **Middle East — Gaza: Two aid workers killed in Gaza.** An Israeli strike
   hits a Gaza clinic; two Doctors Without Borders (MSF) staff members dead.

The footer ticker adds three more stories reported on the day: November was
the first month more than 2°C above pre-industrial levels; Trump seeks a
$1.5 trillion defence budget; 224 dead as a migrant boat sinks off
Mauritania.

## How it works

`main.ts` renders everything from scratch: a 5×7 bitmap font embedded in the
source draws all text, and the six pictograms (flags and the Great Hall,
a satellite in orbit, a seismograph trace over cracked ground, a damaged
building under an explosion, a film strip with a gold coin and rising bars,
a clinic with a red cross) are drawn with rectangles, circles and lines.
The PNG is encoded with `node:zlib` — no external images, no fonts from
disk, no network, no clock, no randomness.

## Run

```sh
node main.ts
# writes output/entry.png (20,587 bytes, 1024x1024, deterministic)
```

## License

MIT — see [LICENSE](LICENSE).
