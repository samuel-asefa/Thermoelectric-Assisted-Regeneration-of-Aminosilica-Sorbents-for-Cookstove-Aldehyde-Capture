# The study

This covers how the device model works, what it found, and what was wrong with the first version. Every number comes from `results/device_study.json`, which `python -m device.study` writes.

## What was wrong with the first version

The code in `src/` and the figures in `figures/` are the first version. I left them as they were.

1. **It couldn't clean itself.** The plan was to heat the sorbent with electricity from the thermoelectrics. Each of the 1,500 designs in the sweep was assumed to reach 80 K above room temperature. The sweep also recorded how much energy each one had, and none had enough. The median design could warm its bed by 0.3 K and the best by 7.5 K. In the cycling runs, the baseline bed peaked at 299.4 K and released 0.2% of its formaldehyde.
2. **The smoke was about 1,000 times too strong.** A comment says 1 ppm of formaldehyde is 0.04 mol/m³. It's 0.00004. The sweep covered 245 to 2,446 ppm.
3. **The release temperature was too low.** It assumed 105 °C. Nomura and Jones reported that formaldehyde doesn't come off this kind of material below 130 °C.
4. **The thermoelectric voltage was about half what it should be.** It used 220 µV/K per couple, which is the value for a single leg. A couple has two.
5. **Some plotted lines weren't simulated.** The loading during regeneration was a straight line drawn between the start and end values.
6. **Packing was counted twice.** The bed density was already the packed density, and the transport model multiplied it by the solid fraction again.
7. **Two references need checking.** The 1.4 mmol/g capacity is credited to Bollini 2011, but it matches Nomura and Jones 2013. The DOI listed for Nomura and Jones 2014 also doesn't match the one I found (10.1002/chem.201304954).

## The new design

The stove's heat bakes the sorbent directly, and the electricity only runs the fan. A hood above the pot pulls smoke down a duct and out through half of a drum. The other half sits against the stove and bakes. Turning the drum half a turn swaps them.

| | |
| --- | --- |
| Hood height | 73 cm above the pot |
| Drum | 29 cm across, 30 cm tall, 10 mm of 2.7 mm pellets |
| Sorbent | 1.58 kg in two cartridges |
| Thermoelectrics | 4 modules, 4.5 W |
| Airflow | 37 L/s at 30 Pa |
| Air at the filter | 64 °C |
| Hottest bake | 157 °C, which releases 99.9% |
| Heat taken from the fire | 450 W of 6,670 W |

## How the model works

- **Smoke.** Standard fire plume equations give the flow and temperature at each hood height. The hood catches whatever share of the plume the fan can pull, times 0.8 for drafts.
- **Fan and thermoelectrics.** The model finds the airflow where the fan uses exactly what the modules make. The modules include Peltier and Joule heat, and the air that cools them is the same warm air going to the filter.
- **Sorbent.** Formaldehyde and acetaldehyde compete for the same sites (Langmuir). Uptake is limited by the air film around each pellet and by a rate constant inside it. Release follows an Arrhenius rate set so that 5% is gone by 130 °C at 10 K/min.
- **Baking.** The cartridge is treated as one temperature, heated by the stove and by preheated purge air.
- **Days.** It repeats 3 hours of catching and 3 hours of baking until the days look the same.

## Results

**Main case.** Formaldehyde added to the kitchen drops by 35%, from 1.50 to 0.98 mg/m³. The WHO guideline is 0.1 mg/m³.

**With everything uncertain.** I drew 13 inputs at random 2,000 times. The median cut is 15%, and 90% of runs fall between 2% and 48%. 39% of runs beat a 20% cut. The cartridge baked at least 95% clean in 60% of them. The rest mostly had cooler stove walls: in a separate check, 87% came clean with walls above 277 °C and 13% with walls below 237 °C. Pellets with a stronger grip are also harder to clean, so the best sorbent isn't simply the stickiest one.

**What matters most.** Rank correlation with the cut:

| Input | Correlation |
| --- | --- |
| Binding strength | 0.76 |
| Wood burned per hour | −0.45 |
| Share of heat in the plume | −0.32 |
| Hood quality | 0.19 |
| Stove wall temperature | 0.13 |

A 20% cut needs a binding constant of at least 2,300 m³/mol at 25 °C. The first study assumed 500, which gives 4%.

**No hood.** The same box standing in the room, with fresh cartridges, cuts 17% to 22% at any binding strength. If the sorbent turns out to be weak, that's the better product.

**Worn pellets.** With 60% of the original capacity left, the cut falls from 35% to 25%.

**Number of modules.** I searched 12,000 designs with up to 1.6 kg of sorbent and scored each on its average across weak, middle and strong binding. Going from 1 to 4 modules raises that average from 20% to 29%. Six only gets to 31%, so I stopped at four.

## Checks

- The model creates or loses no formaldehyde, to 1 part in 10⁹.
- It matches the exact answers for a gas-film-limited bed and for Arrhenius release.
- A grid 4 times finer, with time steps 4 times shorter, changes the main result from 34.55% to 34.52%.
- The JavaScript in the lab matches the Python to 1 part in 10⁶ on five designs.
- Published stove generators have made 4.2 to 5.9 W from a single module. This model gets 1.1 W from each, so it isn't counting on unusual hardware.

## Limits

- Nothing has been built.
- I read several source values in search excerpts and not in the full papers. They're marked in `references/device_parameters.csv`. Check them before citing them.
- Steam, grease, soot and worn-out amines aren't modeled, and all of them would make it worse.
- It doesn't remove carbon monoxide, and the grease mesh won't stop most fine soot.
- Pulling 450 W through a stove wall may need a metal probe in the fire.
- Burning the vapor that bakes off is assumed. Nobody has measured it here.
- The hardware files are a starting point. They have no fasteners, folds or tolerances yet.

## Sources

- Nomura and Jones, 2013, [10.1021/am400810s](https://doi.org/10.1021/am400810s)
- Nomura and Jones, 2014, [10.1002/chem.201304954](https://doi.org/10.1002/chem.201304954)
- Zhang and Smith, 1999, carbonyls from cookstoves in China, [10.1021/es9812406](https://doi.org/10.1021/es9812406)
- Wood-burning emission factors, [PMC2855181, table 6](https://pmc.ncbi.nlm.nih.gov/articles/PMC2855181/table/tbl6)
- Stove thermoelectrics: [Applied Energy 102, 374 (2013)](https://ideas.repec.org/a/eee/appene/v102y2013icp374-385.html) and [PMC9862598](https://pmc.ncbi.nlm.nih.gov/articles/PMC9862598)
- WHO Guidelines for Indoor Air Quality: Selected Pollutants, 2010
