# Cookstove Filter

**A formaldehyde filter for wood stoves that runs its fan on the stove's heat and bakes itself clean.** It's a design and a simulation so far. You can take it apart in 3D.

### [Open the site](https://samuel-asefa.github.io/Thermoelectric-Assisted-Regeneration-of-Aminosilica-Sorbents-for-Cookstove-Aldehyde-Capture/)

It runs in your browser with nothing to install.

<img src="docs/images/home.jpg" alt="The filter hanging over a wood stove in a small kitchen, with formaldehyde drawn as pink dots" width="1280">

[Lab](https://samuel-asefa.github.io/Thermoelectric-Assisted-Regeneration-of-Aminosilica-Sorbents-for-Cookstove-Aldehyde-Capture/lab/) · [Full study](STUDY.md) · [Parts and files](hardware) · [What was wrong with the first version](STUDY.md#what-was-wrong-with-the-first-version)

## What it's about

Wood smoke carries formaldehyde, and silica coated with amines can catch it. The catch is that the silica fills up, and you need heat to empty it.

My first version tried to make that heat with electricity from thermoelectric modules on the stove. When I went back and checked, none of its 1,500 designs made enough. The best one warmed the filter by 7.5 °C, and it needs to get past 130 °C.

So I redesigned it. Now the stove bakes the filter directly, and the thermoelectrics only run a fan. The filter is a drum with two halves. One catches while the other bakes, and you turn it once a day.

## Results

| | Formaldehyde cut |
| --- | --- |
| Main case | 35% |
| Median of 2,000 runs with random inputs | 15% |
| Range for 9 in 10 of those runs | 2% to 48% |
| If the pellets bind as weakly as I first assumed | 4% |
| Same box in the room with no hood | 17% to 22% |

Most of that spread comes from how tightly the pellets hold formaldehyde at low levels. I couldn't find a measurement of it, so that's the first thing to test in a lab.

It doesn't make smoke safe. Carbon monoxide and most fine soot go right past it, and a chimney or a cleaner stove is better where that's possible.

![The lab, with the drum opened up and sliders for the design](docs/images/lab.jpg)

## Run it

I used Python 3.11 and Node 22.

```bash
pip install -r requirements.txt
```

To redo the study (about 15 seconds on an M4 Max):

```bash
python -m device.study
```

To write the hardware files again:

```bash
node site/tools/export-hardware.mjs
```

To open the site, run this and go to <http://localhost:8080>:

```bash
python3 -m http.server 8080 --directory site
```

To run the tests:

```bash
python -m pytest tests
cd site && npm test
```

## What's in here

| Folder | Contents |
| --- | --- |
| `device` | The model of the whole device, and the study |
| `results` | What the study produces |
| `hardware` | 3D models, flat patterns, parts list and dimensions |
| `site` | The website and lab, in plain JavaScript with three.js |
| `references` | Where each input came from |
| `tests` | Python tests. The site's are in `site/tests` |
| `src`, `data`, `figures`, `validation` | The first version. Don't use those numbers |
