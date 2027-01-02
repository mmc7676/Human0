# Values corrected on December 28, 2026

The physics checks on the graph found them. The list the code reads is `server/catalog-corrections.json`; this page is made from it.

| Body | Value | Was | Now | Why | Source |
|---|---|---|---|---|---|
| Miranda | orbit size, km | 129390 | 129846 | the old size did not fit its period; JPL Horizons puts it 129,677 to 129,965 km away on three dates | [NASA JPL, Planetary Satellite Mean Elements, URA182 (read December 28, 2026)](https://ssd.jpl.nasa.gov/sats/elem/sep.html) |
| Charon | density, g/cm3 | 1.853 | 1.701 | JPL's table prints 1.853, which its own mass and radius for Charon do not give (1.705) | [Nimmo et al. 2017, Icarus 287](https://arxiv.org/abs/1603.00821) |
| Jupiter | J2 | 0.014736 | 0.0146965735 | the laws and the orbit code used two different values | [Durante et al. 2020 (Juno), table 2](https://cris.unibo.it/retrieve/e1dcb333-d587-7715-e053-1705fe0a6cc9/2020%20Durante%20-%20Jupiter%20Juno%20mid-mission.pdf) |
| Jupiter | J2 | 0.014697 | 0.0146965735 | the laws and the orbit code used two different values | [Durante et al. 2020 (Juno), table 2](https://cris.unibo.it/retrieve/e1dcb333-d587-7715-e053-1705fe0a6cc9/2020%20Durante%20-%20Jupiter%20Juno%20mid-mission.pdf) |
| Moon | J2 | 0.0002027 | 0.00020321572 | the laws and the orbit code used two different values | [Williams et al. 2014 (GRAIL, GL0660B)](https://doi.org/10.1002/2013JE004559) |
| Moon | J2 | 0.00020323 | 0.00020321572 | the laws and the orbit code used two different values | [Williams et al. 2014 (GRAIL, GL0660B)](https://doi.org/10.1002/2013JE004559) |
| HD 93351 b | eccentricity | -0.129287 | 0.549 | an eccentricity cannot be negative | [NASA Exoplanet Archive, Planetary Systems table (read December 28, 2026)](https://exoplanetarchive.ipac.caltech.edu/) |
| HD 155918 b | eccentricity | -0.079533 | 0.194 | an eccentricity cannot be negative | [NASA Exoplanet Archive, Planetary Systems table (read December 28, 2026)](https://exoplanetarchive.ipac.caltech.edu/) |
| HD 39392 b | orbit size, AU | 0.11 | 1.08 | the catalog slipped a decimal | [Wilson et al. 2016, table 3](https://arxiv.org/abs/1602.02749) |
| HIP 12961 b | orbit size, AU | 0.13 | 0.25 | the catalog has another number than the paper | [Forveille et al. 2011, table 2](https://arxiv.org/abs/1012.1168) |
| WASP-79 b | orbit size, AU | 0.0362 | 0.0539 | the catalog has another number than the paper | [Smalley et al. 2012, table 4](https://arxiv.org/abs/1206.1177) |
| OGLE2-TR-L9 b | orbit size, AU | 0.0308 | 0.0418 | the later paper says the first one made a calculation error | [Lendl et al. 2010, table 2](https://arxiv.org/abs/1007.0589) |
| LTT 1445 A c | orbit size, AU | 0.0396 | 0.02661 | the catalog has another number than the paper | [Winters et al. 2022, table 3](https://arxiv.org/abs/2107.14737) |
| WASP-91 b | period, days | 1.798581 | 2.798581 | the catalog mistyped the first digit | [Anderson et al. 2017, table 2](https://arxiv.org/abs/1701.03776) |
| Kepler-538 b | orbit size, AU | 0.4669 | 0.3548 | the catalog has another number than the paper | [Mayo et al. 2019, table 2](https://arxiv.org/abs/1908.08585) |
| EPIC 220674823 c | orbit size, AU | 0.064 | 0.105 | the catalog has another number than the paper | [Guenther et al. 2017, table 4](https://arxiv.org/abs/1705.04163) |
| TOI-519 b | orbit size, AU | 0.012 | 0.0159 | the first paper only had the star's rough size | [Kagetani et al. 2023, tables 1 and 4](https://arxiv.org/abs/2304.14703) |
| TOI-519 b | mass, Jupiters | 14 | 0.463 | 14 was an upper limit; the mass has since been measured | [Kagetani et al. 2023, tables 1 and 4](https://arxiv.org/abs/2304.14703) |
| Kepler-1705 b | orbit size, AU | 0.08 | 0.08905 | the paper's orbit in star radii (15.21) times its star radius (1.259 Suns) | [Leleu et al. 2021, tables 1 and 2](https://arxiv.org/abs/2111.06825) |
| Kepler-1705 c | orbit size, AU | 0.0416 | 0.1033 | the paper's orbit in star radii (17.64) times its star radius (1.259 Suns) | [Leleu et al. 2021, tables 1 and 2](https://arxiv.org/abs/2111.06825) |
| Kepler-445 b | orbit size, AU | 0.102 | 0.02139 | the catalog took the orbit in star radii (21.9) as if the star were as wide as the Sun; it is 0.21 as wide | [Muirhead et al. 2015, tables 2 to 4](https://arxiv.org/abs/1501.01305) |
| Kepler-445 c | orbit size, AU | 0.141 | 0.02949 | the catalog took the orbit in star radii (30.2) as if the star were as wide as the Sun; it is 0.21 as wide | [Muirhead et al. 2015, tables 2 to 4](https://arxiv.org/abs/1501.01305) |
| Kepler-445 d | orbit size, AU | 0.2 | 0.0419 | the catalog took the orbit in star radii (42.9) as if the star were as wide as the Sun; it is 0.21 as wide | [Muirhead et al. 2015, tables 2 to 4](https://arxiv.org/abs/1501.01305) |
| Kepler-446 b | orbit size, AU | 0.067 | 0.01585 | the catalog took the orbit in star radii (14.2) as if the star were as wide as the Sun; it is 0.24 as wide | [Muirhead et al. 2015, tables 2 to 4](https://arxiv.org/abs/1501.01305) |
| Kepler-446 c | orbit size, AU | 0.104 | 0.025 | the catalog took the orbit in star radii (22.4) as if the star were as wide as the Sun; it is 0.24 as wide | [Muirhead et al. 2015, tables 2 to 4](https://arxiv.org/abs/1501.01305) |
| Kepler-446 d | orbit size, AU | 0.147 | 0.03527 | the catalog took the orbit in star radii (31.6) as if the star were as wide as the Sun; it is 0.24 as wide | [Muirhead et al. 2015, tables 2 to 4](https://arxiv.org/abs/1501.01305) |
| HAT-P-65 b | eccentricity | 0.3 | missing | 0.3 was the upper limit; the paper takes the orbit as round and measures no stretch | [Hartman et al. 2016](https://arxiv.org/abs/1609.02767) |
| WASP-34 c | orbit size, AU | 14.96 | missing | 14.96 is the planet's mass, copied into its orbit size; the paper gives no size | [Knutson et al. 2014](https://arxiv.org/abs/1312.2954) |
| TOI-2048 b | orbit size, AU | 0.19 | missing | the paper gives no size in AU, only 32.5 star radii | [Newton et al. 2022, table 8](https://arxiv.org/abs/2206.06254) |
| WASP-60 | mass, Suns | 0.514 | 1.078 | 0.514 is the planet's mass, copied to the star | [Hebrard et al. 2013, table 3](https://arxiv.org/abs/1211.0810) |
| WASP-109 | mass, Suns | 0.91 | 1.203 | 0.91 is the planet's mass, copied to the star | [Anderson et al. 2014 (WASP-109), table 6](https://arxiv.org/abs/1410.3449) |
| Kepler-441 | mass, Suns | 0.0572 | 0.572 | the catalog slipped a decimal | [Torres et al. 2015, table 6](https://arxiv.org/abs/1501.01101) |
| Kepler-1705 | mass, Suns | 0.838 | 1.139 | the star was measured again | [Leleu et al. 2021, tables 1 and 2](https://arxiv.org/abs/2111.06825) |
| Kepler-1705 | star radius, Suns | 0.768 | 1.259 | the star was measured again | [Leleu et al. 2021, tables 1 and 2](https://arxiv.org/abs/2111.06825) |
| TOI-519 | mass, Suns | 0.37 | 0.335 | the star was measured again | [Kagetani et al. 2023, tables 1 and 4](https://arxiv.org/abs/2304.14703) |
| TOI-519 | star radius, Suns | 0.37 | 0.35 | the star was measured again | [Kagetani et al. 2023, tables 1 and 4](https://arxiv.org/abs/2304.14703) |
| Kepler-34 | orbit size, AU | 0.11590877 | 0.22882 | the catalog lists how far one star is from the middle, not from the other star | [Welsh et al. 2012, supplementary table 1](https://arxiv.org/abs/1204.3955) |
| GW170817 | final mass, Suns | 2.8 | missing | 2.8 is an upper limit in the paper, not a mass; it is kept as final_mass_max_msun | [Abbott et al. 2019 (GWTC-1), table III](https://arxiv.org/abs/1811.12907) |
| OGLE-2019-BLG-0299 b | its star | KMT-2017-BLG-2509 | OGLE-2019-BLG-0299 | two different stars in two parts of the sky, reported in one paper and filed as one system | [Han et al. 2021, tables 1 and 6](https://arxiv.org/abs/2109.07068) |
| 877 pulsar values | spin period (30) and age (847) | 0 | missing | the ATNF Pulsar Catalogue gives no value for these; the table had 0. 30 spin periods and 847 ages | galaxy.json |

## Mergers heavier after than before

No mass was changed. The catalog gives each number as a middle value of its own, so the two masses before do not add up to its total. `server/wave-masses.json` now holds the catalog's own total and the error bars. Against that total, all 278 mergers lose mass. GW170817 has no final mass, only an upper limit of 2.8 Suns.

## Still inconsistent: 149 planets

The orbit size, period and star mass on file do not fit Kepler's third law within 10%, and no source read settles which is wrong. The values stay as the catalog has them. off_percent: how far the period on file is from the one that size and mass give.

| Planet | Off by | Why |
|---|---|---|
| CoRoT-29 b | 14% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| DE CVn b | -41.2% | it circles two stars, 0.92 Suns together; the catalog lists only the white dwarf, 0.51 ([paper](https://arxiv.org/abs/1811.08625)) |
| EPIC 201170410 b | 53.7% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2009.09285)) |
| EPIC 201596316 b | 18.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| EPIC 220504338 b | 16% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| EPIC 220674823 b | 30.7% | two papers give 0.011 and 0.0116 AU, both too small for the period; the error bar of the second reaches it ([paper](https://arxiv.org/abs/1705.04163)) |
| EPIC 228735255 b | 25.6% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| EPIC 22881391 b | -24.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| FN Lyr b | 380% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| G 9-40 b | 12.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| GJ 180 b | 10.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| GJ 180 d | 11.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| GJ 229 b | 28.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| GJ 229 c | 28.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| GJ 422 b | -11.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| GJ 682 c | 10.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Gliese 3470 b | 19.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Gliese 676 A c | -14.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HAT-P-31 b | 17.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 102329 b | -15.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 104985 b | -10.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 113337 b | 19.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 116029 b | -10.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 122430 b | 19% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 12661 c | 18.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 128356 b | -18.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 141399 e | 26.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 148156 b | -20.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 148427 b | 21.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 164604 b | 23.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 178911 B b | 12.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 179079 b | 13.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 192699 b | -18.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 208487 b | 11.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 212771 b | -18.6% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 219828 b | 22% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 224538 b | 17.6% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 224693 b | -24.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 22532 b | 14.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 22946 b | -15.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 22946 c | -15.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 22946 d | -15.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 240210 b | -18.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 28109 b | 40.7% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2205.09046)) |
| HD 28185 b | 11.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 330075 b | 17.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 33283 b | -19.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 39091 b | 10.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 40956 b | 35.3% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/1711.07173)) |
| HD 41004 A b | -24.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 62509 b | -10.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 64121 b | 17.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 86081 b | -16.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HD 95089 b | -12.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HIP 67851 b | -11% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HIP 67851 c | -10.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| HIP 70849 b | -30.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-285 b | 16.1% | the paper's own orbit size does not fit its star mass and period ([paper](https://research.chalmers.se/publication/509604)) |
| K2-285 c | -24.7% | the paper's own orbit size does not fit its star mass and period ([paper](https://research.chalmers.se/publication/509604)) |
| K2-285 d | -35.5% | the paper's own orbit size does not fit its star mass and period ([paper](https://research.chalmers.se/publication/509604)) |
| K2-285 e | -51.9% | the paper's own orbit size does not fit its star mass and period ([paper](https://research.chalmers.se/publication/509604)) |
| K2-286 b | -19.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-288 B b | -25.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-290 c | -14.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-316 b | 11.4% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-316 c | -34.3% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-317 b | -14.6% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-318 b | -47.8% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-319 b | 20.6% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-320 b | 11.8% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-321 b | -41.3% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-322 b | 23.2% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-325 b | 14.9% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-326 b | -11.9% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2007.12744)) |
| K2-33 b | 32.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-356 b | -14.6% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-357 b | -19.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-358 b | 17.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-411 b | -23.1% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2210.10805)) |
| K2-413 b | 57.6% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2210.10805)) |
| K2-413 c | 49.4% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2210.10805)) |
| K2-414 c | 26.7% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/2210.10805)) |
| K2-417 b | -14.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| K2-60 b | -15.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| KIC 10001893 b | 16.6% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| KIC 10001893 d | 52.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| KOI-1860 b | 76.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| KOI-806.01 | 10.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-1004 b | -12% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-1661 b | -12.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-1708 b-i | 17.5% | it is a possible moon of Kepler-1708 b, not confirmed, and these numbers are not an orbit around the star ([paper](https://arxiv.org/abs/2201.04643)) |
| Kepler-186 b | 15.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-186 c | 16% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-186 d | 15.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-186 e | 16.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-210 b | 210.3% | the paper measures the orbit in star radii from the transits, and that does not fit its star mass and period ([paper](https://arxiv.org/abs/1403.3238)) |
| Kepler-210 c | 138.9% | the paper measures the orbit in star radii from the transits, and that does not fit its star mass and period ([paper](https://arxiv.org/abs/1403.3238)) |
| Kepler-27 b | -16.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-27 c | -17.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-410 A b | 25.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-421 b | 27.6% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-436 b | -24.2% | the paper's own orbit size does not fit its star mass and period; its error bars reach that far ([paper](https://arxiv.org/abs/1501.01101)) |
| Kepler-440 b | 76.3% | the paper's own orbit size does not fit its star mass and period; its error bars reach that far ([paper](https://arxiv.org/abs/1501.01101)) |
| Kepler-441 b | -16.2% | the paper's own orbit size does not fit its star mass and period; its error bars reach that far ([paper](https://arxiv.org/abs/1501.01101)) |
| Kepler-443 b | 20% | the paper's own orbit size does not fit its star mass and period; its error bars reach that far ([paper](https://arxiv.org/abs/1501.01101)) |
| Kepler-445 b | 10.8% | corrected, but the star's radius is only known to 14%, and the orbit size rests on it ([paper](https://arxiv.org/abs/1501.01305)) |
| Kepler-445 c | 11.7% | corrected, but the star's radius is only known to 14%, and the orbit size rests on it ([paper](https://arxiv.org/abs/1501.01305)) |
| Kepler-445 d | 10.4% | corrected, but the star's radius is only known to 14%, and the orbit size rests on it ([paper](https://arxiv.org/abs/1501.01305)) |
| Kepler-447 b | -12.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-45 b | 16.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-50 b | 11.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-50 c | 11.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-63 b | 13.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-69 b | 17.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-69 c | 16.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-90 f | 12.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-968 b | 14.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-968 c | 14.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Kepler-968 d | 14.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| LTT 9779 b | -12.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| MASCARA-1 b | -13.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| NGTS-14 A b | 13.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| NGTS-16 b | 11.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| NGTS-17 b | 16.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| NGTS-18 b | -11.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| NGTS-4 b | 21.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-1098 b | -19.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-1227 b | 17.1% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-1268 b | 13.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-1288 b | -21.5% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-132 b | 35.7% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/1911.02012)) |
| TOI-1411 b | -12.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-1807 b | 78% | a later paper gives 0.0135 AU, give or take 0.002, and that does not settle it ([paper](https://arxiv.org/abs/2210.04162)) |
| TOI-181 b | -10.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-1820 b | -25% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-198 b | -39.4% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-2076 b | 64.9% | the first paper's size (0.0631 AU) and a later one's (0.0682 AU) both miss what the period and star mass need ([paper](https://arxiv.org/abs/2203.03194)) |
| TOI-2158 b | 23.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-262 b | -55.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-451 b | 11.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-470 b | -24.2% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-615 b | -12.9% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-733 b | -14.7% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| TOI-892 b | 18% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| WASP-33 b | 10.8% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |
| Wendelstein-1 b | 24.2% | the paper's own orbit size does not fit its star mass and period; its error bars reach that far ([paper](https://arxiv.org/abs/2005.13560)) |
| Wendelstein-2 b | 14.6% | the paper's own orbit size does not fit its star mass and period; its error bars reach that far ([paper](https://arxiv.org/abs/2005.13560)) |
| XO-6 b | -46.3% | the paper's own orbit size does not fit its star mass and period ([paper](https://arxiv.org/abs/1612.02776)) |
| iota Draconis b | 15.3% | the catalog's orbit size, period and star mass do not fit each other, and its papers were not read one by one; most often the star was measured again after the size was worked out |

Also marked: the pair 30 Ari A (the catalog lists its size to one figure (0.02 AU)) and how close GJ 3222 b comes to its star (its radius is an estimate, not a measurement, and its stretch (0.929) is known only to within about 0.08, which decides how close it comes).
