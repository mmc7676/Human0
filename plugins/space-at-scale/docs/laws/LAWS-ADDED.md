# The 137 laws added on December 31, 2026

Source = who found it, from common knowledge, not looked up one by one. Constants = measured by changing each constant by 10% and watching the law; those in brackets reach it only through sizes, warmth or sunlight.

## Root laws (10)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| R14 | **Least action.** Of all the ways to get from here to there, things take the one whose action does not change when the path is nudged | d(integral of (motion energy - stored energy) dt) = 0 | Maupertuis 1744, Euler, Lagrange 1788, Hamilton 1834 | Q2 | G (h, e, eps0, me, mp) |
| R15 | **Every symmetry keeps something constant (Noether).** Because the laws are the same tomorrow, elsewhere and in every direction, energy, momentum and spin never change | dL/ds = 0 for a shift s means dQ/dt = 0 | Noether 1918 | R14 | none |
| R16 | **Space and time mix with speed (Lorentz).** A fast mover's clock runs slow and its length shrinks, and two speeds never add up to more than light | t = g (t0 + v x / c^2); w = (u + v) / (1 + u v / c^2) | Lorentz 1904, Einstein 1905 | R3 | c (h, mp, weak) |
| R17 | **Energy and momentum of fast things.** Energy, momentum and mass are tied like the sides of a right triangle, and light has momentum without mass | E^2 = (p c)^2 + (m c^2)^2 | Einstein 1905, Dirac 1928 | R3, P2 | c, h, mp |
| R18 | **Everything has a wavelength (de Broglie).** The more momentum a thing has, the shorter its wave | wavelength = h / p | de Broglie 1924 | R7 | h, e, me, mp, dm |
| R19 | **Large waves give back everyday motion (correspondence, Ehrenfest).** On average a wave packet moves the way Newton says, and large atoms ring at the speed their electron goes round | d<p>/dt = -<dV/dx>; line n+1 to n becomes the orbit rate | Bohr 1920, Ehrenfest 1927 | R7 | h, e, eps0, me, mp |
| R20 | **No hidden local settings (Bell).** Two linked particles agree more often than any plan they carried along could explain | any local plan gives S <= 2; quantum waves reach 2 sqrt(2) | Bell 1964, Clauser et al. 1969 | Q2 | none |
| R21 | **An unknown state cannot be copied.** No machine makes a perfect copy of a quantum state it does not know | no U with U \|a>\|0> = \|a>\|a> for every a | Wootters and Zurek 1982, Dieks 1982 | Q1, Q2 | none (stated, no number) |
| R22 | **Contact washes out waves (decoherence).** A wave that touches many other things loses its pattern, so large things have one place | the off-diagonal terms of the state fade as e^(-t / time) | Zeh 1970, Lindblad 1976 | Q1, Q2, P4 | none (stated, no number) |
| R23 | **A field shifts waves that never touch it (Aharonov-Bohm).** Electrons passing either side of a hidden magnet shift their pattern, once for each packet of field enclosed | shift = e x flux / hbar | Aharonov and Bohm 1959 | R7, R2 | h, e |

## Electricity and magnetism (14)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| B1 | **Pull and push between charges (Coulomb).** Like charges push, unlike charges pull, a quarter as hard at twice the distance | F = q1 q2 / (4 pi eps0 r^2) | Coulomb 1785 | R2 | G, h, e, eps0, me, mp |
| B2 | **Field lines start and end on charge (Gauss).** The electric field through a closed surface counts the charge inside | flux of E = charge / eps0 | Gauss 1835 | R2 | eps0 (G, h, e, me, mp) |
| B3 | **No lone magnetic poles (Gauss for magnetism).** Every magnetic field line that leaves a surface comes back in | flux of B through a closed surface = 0 | Gauss 1839, Maxwell 1865 | R2 | none (G, h, e, eps0, me, mp) |
| B4 | **Changing magnetism makes voltage (Faraday, Lenz).** A changing magnetic field drives a current that works against the change | voltage = -d(flux) / dt | Faraday 1831, Lenz 1834 | R2 | none |
| B5 | **Current makes magnetism (Ampere, Maxwell).** A current, or a changing electric field, wraps a magnetic field around itself | B round a loop = mu0 (current + eps0 d(flux of E) / dt) | Ampere 1826, Maxwell 1861 | R2 | c, eps0 |
| B6 | **Field of a piece of wire (Biot-Savart).** Each piece of a current adds its own small field | dB = mu0 I dl x r / (4 pi r^3) | Biot and Savart 1820 | B5 | c, eps0 (G, h, e, me, mp) |
| B7 | **Push on a moving charge (Lorentz force).** An electric field pushes a charge along, a magnetic field pushes it sideways and makes it circle | F = q (E + v x B) | Heaviside 1889, Lorentz 1895 | R2, R3 | e, me, mp |
| B8 | **Shaken charges shine (Larmor).** A charge that speeds up, slows down or turns gives off light | power = q^2 a^2 / (6 pi eps0 c^3) | Larmor 1897 | R2 | c, h, e, eps0, me |
| B9 | **Light carries energy in its fields (Poynting).** Energy flows where electric and magnetic fields cross | flow = E x B / mu0 | Poynting 1884 | R2, P2 | c, eps0 (G, h, e, me, mp, dm, strong, weak) |
| B10 | **Current follows voltage (Ohm).** Twice the voltage drives twice the current through the same thing | V = I R | Ohm 1827 | R2, H13 | c, h, e, eps0, me, mp |
| B11 | **Currents and voltages add up (Kirchhoff's circuit laws).** What flows into a joint flows out, and voltages round a loop cancel | sum of currents = 0; sum of voltages = 0 | Kirchhoff 1845 | R9, P2 | none |
| B12 | **Storing charge (capacitance).** A conductor holds charge in proportion to voltage, and the field around it holds the energy | C = Q / V; energy per volume = eps0 E^2 / 2 | Volta 1782, Faraday 1837 | B2 | eps0 (G, h, e, me, mp) |
| B13 | **Coils and ringing circuits (inductance).** A coil resists a change of current, and with a capacitor it rings at one note | V = -L dI/dt; f = 1 / (2 pi sqrt(L C)) | Henry 1832, Thomson 1853 | B4, B11, B12 | none |
| B14 | **Spins circle a field (Larmor precession).** A spinning magnet such as a proton swings round a magnetic field at a rate set by the field alone | f = g q B / (4 pi m); dM/dt = -g M x B | Larmor 1897, Bloch 1946, Landau and Lifshitz 1935 | B7, R7 | e, mp |

## Everyday motion (6)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| U1 | **Crashes share momentum.** Things that collide pass momentum between them, and the most energy goes over when they weigh the same | m1 u1 + m2 u2 = m1 v1 + m2 v2; most passed on = 4 m1 m2 / (m1 + m2)^2 | Wallis, Wren and Huygens 1668 | P2, R1 | mp, dm |
| U2 | **Work becomes motion.** A push over a distance turns into energy of motion | F d = (1/2) m v^2 - (1/2) m u^2; falling: v = sqrt(2 g h) | Torricelli 1644, Coriolis 1829 | R1 | G (h, e, eps0, me, mp) |
| U3 | **Turning force changes spin (Euler).** A twist changes spin the way a push changes motion, and a lopsided spinner wobbles | twist = I dw/dt + w x (I w) | Euler 1758 | R1, P2 | none (G, h, e, eps0, me, mp) |
| U4 | **Springs and pendulums swing in time.** A pull that grows with distance gives a swing whose beat does not depend on its size | T = 2 pi sqrt(m / k); pendulum T = 2 pi sqrt(length / g) | Galileo 1602, Huygens 1673 | R1 | G (h, e, eps0, me, mp) |
| U5 | **Stretch follows pull (Hooke).** A solid gives in proportion to the load until it yields | stress = stiffness x stretch | Hooke 1678, Young 1807 | N5, R1 | G (h, e, eps0, me, mp) |
| U6 | **Turning ground bends paths (Coriolis).** On a spinning world moving things drift sideways, so winds circle a low instead of filling it | sideways pull = 2 v x spin; wind = pressure step / (density x 2 spin sin(latitude)) | Coriolis 1835, Foucault 1851, Buys Ballot 1857 | R1, T6 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |

## Waves and sound (7)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| W1 | **Waves: speed is length times beat.** A wave carries a shape along at a speed set by what it travels in | v = f x wavelength; d2y/dt2 = v^2 d2y/dx2 | d'Alembert 1747 | R1, R2 | c, mp (G, h, e, eps0, me, dm, strong, weak) |
| W2 | **Waves add (interference).** Where crests meet crests waves grow, where crests meet troughs they cancel | y = y1 + y2; bright where the path differs by whole waves | Young 1801, Michelson 1881 | W1 | none |
| W3 | **Standing waves and resonance.** A closed space rings only at notes whose waves fit | f_n = n v / (2 L); on a sphere f_n = c sqrt(n (n + 1)) / (2 pi R) | Sauveur 1701, Helmholtz 1863, Schumann 1952 | W2 | c, mp (G, h, e, eps0, me, dm, strong, weak) |
| W4 | **Short sounds have no pure note (bandwidth).** The shorter a wave lasts, the more notes it is made of | time spread x frequency spread >= 1 / (4 pi) | Fourier 1822, Gabor 1946 | W2 | none |
| W5 | **Waves on water.** In deep water long waves run faster; in shallow water only the depth counts, and waves pile up as they reach the shore | speed = sqrt(g / k x tanh(k depth)); height grows as depth^(-1/4) | Airy 1841, Green 1838 | M1, W1 | G (h, e, eps0, me, mp) |
| W6 | **Lone waves (solitons).** A hump that spreads and steepens in equal measure runs on unchanged, faster the taller it is | dy/dt + v (1 + 3y/2h) dy/dx + (v h^2 / 6) d3y/dx3 = 0; speed = v (1 + height / 2h) | Scott Russell 1834, Korteweg and de Vries 1895 | W5 | none |
| W7 | **Moving sources change the note, and fast ones drag a cone.** Sound from something coming closer is higher, and past the speed of sound it piles up in a cone | f = f0 / (1 - v / sound); sin(half angle) = sound / v | Doppler 1842, Mach 1887 | W1, M2 | mp (c, G, h, e, eps0, me, dm, weak) |

## Light, particles and clocks (23)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| L20 | **Light bends at a surface (Snell).** Light turns where it slows down, and past one angle it cannot get out | n1 sin(a1) = n2 sin(a2) | Ibn Sahl 984, Snell 1621 | R2, W1 | c, h, e, eps0, me, mp |
| L21 | **How much a surface reflects (Fresnel).** Every surface sends back a share of the light, and at one angle only one polarization | share = ((n - 1) / (n + 1))^2 straight on; tan(Brewster angle) = n | Fresnel 1823, Brewster 1815 | R2, L20 | c, h, e, eps0, me, mp |
| L22 | **Light takes the quickest way (Fermat).** Of all paths, light takes one whose time does not change when it is nudged | d(integral of n ds) = 0 | Fermat 1662 | R14, L20 | c, h, e, eps0, me, mp |
| L23 | **Lenses and mirrors form images.** A curved mirror or lens brings light from one point back to one point | 1 / focus = 1 / object distance + 1 / image distance; sky angle per length = 1 / focus | Kepler 1611, Gauss 1841 | L20 | none |
| L24 | **Polarized light and filters (Malus).** A filter passes the part of the light that swings its way | I = I0 cos^2(angle) | Malus 1809 | R2 | none |
| L25 | **Every point of a wave sends new waves (Huygens-Fresnel).** Light spreads past an edge and leaves stripes beside its shadow | field = sum of wavelets over the open part of the wave | Huygens 1690, Fresnel 1818, Kirchhoff 1882 | R2, W2 | none |
| L26 | **X-rays show how crystals are stacked (Bragg).** Layers of atoms reflect X-rays only at angles where the echoes add | n x wavelength = 2 d sin(angle) | W. H. and W. L. Bragg 1913 | W2, L25 | none (c, h, e, eps0) |
| L27 | **The colors of heat (Planck).** How much light of each color a warm thing gives off is set by its temperature alone | B = (2 h f^3 / c^2) / (e^(h f / k T) - 1) | Planck 1900 | R8, P4 | c, h, T0 (G, e, eps0, me, mp, dm, strong, weak) |
| L28 | **What takes in light well gives it off well (Kirchhoff).** At each color, a good absorber is a good glower | emissivity = absorptivity | Kirchhoff 1859 | L27, P4 | none (stated, no number) |
| L29 | **Slanted light is thinner (Lambert).** Light at a slant spreads over more ground | light on the ground = flux x cos(angle) | Lambert 1760 | L3 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |
| L30 | **Light knocks out electrons (photoelectric effect).** Only light above a certain frequency frees electrons, however bright it is | energy of the electron = h f - work | Hertz 1887, Stoletov 1888, Einstein 1905 | R8, Z2 | c, h (e, eps0, me) |
| L31 | **How fast atoms shine (Einstein, golden rule).** An excited atom drops at its own rate, and passing light of the same color speeds it up, which is how lasers work | rate = w^3 d^2 / (3 pi eps0 hbar c^3) | Einstein 1916, Dirac 1927 | R7, R8, N2 | c, h, e, eps0, me, mp |
| L32 | **X-ray lines count protons (Moseley).** The inner lines of an atom rise with the square of its number of protons, so an element cannot hide | E = (3/4) x 13.6 eV x (Z - 1)^2 | Moseley 1913, Kossel and Sommerfeld 1919 | N2, R5 | c, h, e, eps0, me, mp |
| L33 | **Electric fields split lines (Stark).** An electric field shifts the levels of hydrogen in proportion to its strength | shift = (3/2) n k e a0 x field | Stark 1913, Schwarzschild and Epstein 1916 | R7, B1 | h, e, eps0, me |
| L34 | **Heat blurs lines.** Atoms rushing to and fro smear each line, hotter gas more | width / wavelength = sqrt(8 ln2 k T / (m c^2)) | Rayleigh 1889, Voigt 1912 | L5, H13, L15 | h, e, eps0, me, mp (c, G, dm, strong, weak) |
| L35 | **Light swaps energy with molecules (Raman).** A little of the light that bounces off a molecule comes back redder by one shake of that molecule | 1 / wavelength out = 1 / wavelength in - shake | Raman and Krishnan 1928 | R8, Z10 | none (c, h, e, eps0, me, mp) |
| L36 | **Braking electrons shine (bremsstrahlung).** Hot thin gas glows in X-rays as its electrons swing past nuclei | power per volume ~ e^6 n^2 sqrt(k T) / (h m^(3/2) c^3) | Sommerfeld 1931, Karzas and Latter 1961 | B8, H13 | c, h, e, eps0, me |
| L37 | **Faster than light in water (Cherenkov).** A particle that outruns light in water leaves a blue cone | cos(angle) = c / (n v) | Cherenkov 1934, Frank and Tamm 1937 | R2, L20 | c, h, e, eps0, me, mp |
| L38 | **Magnetized gas twists light (Faraday rotation).** A magnetic field along the way turns the swing of light, long waves most | turn = RM x wavelength^2; RM = e^3 / (8 pi^2 eps0 m^2 c^3) x sum of n B | Faraday 1845 | R2, L24, L12 | c, e, eps0, me |
| L39 | **Light tells if you turn (Sagnac).** Light sent both ways round a turning loop comes back at two times | gap = 4 x area x spin / c^2 | Sagnac 1913 | R3, P5 | c |
| L40 | **Planets dim their star (transits).** A planet crossing its star blocks its own share of the disk | dip = (planet radius / star radius)^2 | Struve 1952 | L9 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |
| L41 | **No lens outshines its source.** Lenses gather light but never make it brighter than the surface it came from | most gathering = 1 / sin^2(half width of the source) | Clausius 1864, Abbe 1873 | L3, H45 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |
| L42 | **Jets that seem to outrun light.** A jet aimed near us chases its own light, so it seems to move faster than it does | seen speed = v sin(a) / (1 - (v / c) cos(a)) | Rees 1966 | P5, R3 | c, G, h, e, eps0, me, mp (dm, strong, weak) |

## Heat, ice, air and chemistry (27)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| H19 | **Disorder counts arrangements (Boltzmann).** Entropy is the count of ways the parts can be arranged with nothing changed outside | S = k ln(count); gas: S = N k (ln((2 pi m k T / h^2)^(3/2) V / N) + 5/2) | Boltzmann 1877, Sackur and Tetrode 1912 | Q2, R7 | h, mp |
| H20 | **Things in touch come to one temperature (zeroth law).** Two things that are each in balance with a third are in balance with each other, which is why thermometers work | T_a = T_c and T_b = T_c means T_a = T_b | Maxwell 1871, Fowler 1931 | P4 | none (stated, no number) |
| H21 | **Heat is energy (first law).** Heat put in either warms a thing or does work, and none is lost | change of energy = heat in - work out | Mayer 1842, Joule 1843, Clausius 1850 | P2 | G, kB, mp (h, e, eps0, me) |
| H22 | **Heat is shared out evenly (equipartition).** Every way a thing can move takes the same share of heat, half of k T | energy = (1/2) k T for each way to move; solids: 3 R | Dulong and Petit 1819, Maxwell 1860, Kopp 1864 | H19, R1 | none |
| H23 | **Heat flows downhill (Fourier).** Heat flows from warm to cold in proportion to how steeply the temperature falls | flow = -conductivity x dT/dx | Fourier 1822 | P4 | c, h, e, eps0, me, mp |
| H24 | **Small differences fade at an even rate (Newton's law of cooling).** A thing a little warmer than its surroundings loses heat in proportion to the difference | dT/dt = -(T - T_around) / time; by glow alone 4 s T^3 per degree | Newton 1701 | L4, H23 | c, h |
| H25 | **Melting and boiling take heat without warming (latent heat).** Breaking the bonds of ice or water takes heat that no thermometer shows | heat = mass x latent heat | Black 1761 | H21, P4 | kB (h, e, eps0, me) |
| H26 | **How many forms can sit side by side (phase rule).** Each extra form of a substance in balance takes away one freedom to change heat or pressure | freedoms = substances - forms + 2 | Gibbs 1876 | P4, H4 | none |
| H27 | **Each gas presses for itself (Dalton).** The pressure of mixed gas is the sum of what each part would press alone | P = P1 + P2 + ... | Dalton 1801 | H13 | none (G, h, e, eps0, me, mp) |
| H28 | **Light gas leaks faster (Graham).** Gas slips through a small hole at a rate that falls with the square root of its weight | rate1 / rate2 = sqrt(m2 / m1) | Graham 1848 | H13 | none |
| H29 | **Real gas takes room and sticks (van der Waals).** Molecules take up room and pull on each other, so gas can turn to liquid, but not above one temperature | (P + a / V^2)(V - b) = R T; T_c = 8 a / (27 R b) | van der Waals 1873 | H13, Z16 | kB (h, e, eps0, me) |
| H30 | **Heat steps make voltage (Seebeck, Peltier, Thomson).** A wire warm at one end and cold at the other has a voltage, and a current carries heat along | V = S (T_hot - T_cold); Peltier heat = S T I | Seebeck 1821, Peltier 1834, Thomson 1851 | H31, B10 | e |
| H31 | **What pushes heat also pushes charge, both ways alike (Onsager).** If a heat step drives a current, then a voltage drives heat with the same strength, because each small step can run backward | L_ab = L_ba | Tolman 1925, Onsager 1931 | H19, R1 | none (stated, no number) |
| H32 | **The way round does not matter (Hess).** A reaction gives the same heat whatever steps it goes through | heat = sum of made - sum of used | Hess 1840 | H21, C1 | none (h, e, eps0, me) |
| H33 | **Reactions settle at a balance (mass action, Le Chatelier).** A reaction stops where forward and back run alike, and it shifts to undo a push | K = e^(-dG / R T); d ln K / dT = dH / (R T^2) | Guldberg and Waage 1864, van 't Hoff 1884, Le Chatelier 1884 | H16 | none (h, e, eps0, me) |
| H34 | **Top speed of a reaction (Eyring).** Even with nothing in its way, a reaction can go no faster than heat shakes its atoms | rate = (k T / h) e^(-dG / R T) | Eyring, Evans and Polanyi 1935 | H16, R8 | h |
| H35 | **Water moves toward salt (osmosis).** Dissolved bits press on a wall that only water passes, just like a gas | pressure = count per volume x k T | van 't Hoff 1885 | H13, H33 | none (h, e, eps0, me) |
| H36 | **Salt lowers the freezing point (Raoult).** Each dissolved bit leaves less room for the water to escape or freeze | P = share of water x P0; drop = R T^2 M / heat of melting x amount | Raoult 1882 | H25, H33 | kB (h, e, eps0, me) |
| H37 | **Gas dissolves in step with its pressure (Henry).** Twice the gas above a liquid puts twice as much in it | dissolved = H x pressure | Henry 1803 | H33, H27 | c, h, e, eps0, me, mp |
| H38 | **Charge makes chemicals (Faraday's law of electrolysis).** Each electron that passes makes or breaks its own share of a molecule | mass = charge x weight / (electrons x N_A e) | Faraday 1833 | R9, C1 | e, mp |
| H39 | **Voltage from a difference in amount (Nernst).** A tenfold difference in dissolved charge across a wall makes a set voltage, which runs batteries and nerves | V = (k T / z e) ln(ratio) | Nernst 1889 | H16, H38 | e |
| H40 | **Atoms combine in whole numbers (Proust, Dalton).** A compound always has the same recipe, and different recipes of the same atoms go by small whole numbers | weights in fixed ratios | Lavoisier 1789, Proust 1794, Dalton 1803, Avogadro 1811 | C1, C2 | none |
| H41 | **Molecules drum on a surface and may stick (Hertz, Knudsen, Langmuir).** How often gas hits a wall is set by its pressure and warmth, and a wall takes gas until it is full | hits = P / sqrt(2 pi m k T); share covered = K P / (1 + K P) | Hertz 1882, Knudsen 1909, Langmuir 1916 | H13, H33 | mp (h, e, eps0, me) |
| H42 | **How far a molecule goes between hits (kinetic theory).** The thinner the gas, the farther a molecule flies before it meets another | path = k T / (sqrt(2) pi d^2 P) | Clausius 1858, Maxwell 1860, Boltzmann 1872 | H13 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |
| H43 | **Warm things hiss and jitter (Brown, Johnson, Nyquist).** What slows a thing down also shakes it, so every warm resistor makes noise | V^2 = 4 k T R x band | Einstein 1905, Johnson and Nyquist 1928 | H22, B10 | none |
| H44 | **Forgetting costs heat (Landauer).** Wiping one bit of memory gives off a least amount of heat | heat >= k T ln 2 | Landauer 1961 | P4, H19 | none |
| H45 | **A crowd in motion never thins out (Liouville, Vlasov, Boltzmann).** Followed through both place and speed, a crowd of particles keeps its density; only collisions stir it | df/dt + v df/dx + a df/dv = collisions | Liouville 1838, Boltzmann 1872, Vlasov 1938 | R14 | none |

## Fluids, solids and charged gas (13)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| M13 | **Thick flow in a pipe (Poiseuille).** Halve the width of a pipe and a sixteenth gets through | flow = pi r^4 x pressure drop / (8 viscosity x length) | Hagen 1839, Poiseuille 1840 | M1 | none |
| M14 | **Seeping through rock and sand (Darcy).** Water seeps through ground in proportion to the pressure behind it | flow = permeability x pressure slope / viscosity | Darcy 1856 | M13 | G (h, e, eps0, me, mp) |
| M15 | **Small things fall slowly (Stokes).** A small ball in air or water settles at a steady speed that grows with the square of its size | drag = 6 pi viscosity r v; v = 2 r^2 g (density step) / (9 viscosity) | Stokes 1851 | M1, H6 | G (h, e, eps0, me, mp) |
| M16 | **Fast flow turns rough (Reynolds, Kolmogorov).** Past a limit smooth flow breaks into whirls, which feed smaller whirls until stickiness ends them | Re = speed x size / thickness; energy ~ k^(-5/3); smallest = (thickness^3 / stirring)^(1/4) | Reynolds 1883, Kolmogorov 1941 | M1 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |
| M17 | **Liquids have a skin (Young, Laplace, Jurin).** A liquid pulls its surface tight, so small drops are round and water climbs thin tubes | pressure inside = 2 tension / r; climb = 2 tension / (density g r) | Jurin 1718, Young 1805, Laplace 1806 | N5, H5 | G (h, e, eps0, me, mp) |
| M18 | **Wings push air down (lift).** A wing or rotor holds up by throwing air down, and a windmill can take only part of the wind | lift = density x speed x circulation; rotor: v = sqrt(weight / (2 density area)) | Kutta 1902, Joukowski 1906, Betz 1920 | M1, R1 | G (c, h, e, eps0, me, mp, dm, strong, weak) |
| M19 | **When heat starts to stir (Rayleigh).** A layer heated from below stays still until buoyancy beats stickiness, then it turns over | Ra = density g expansion (T step) depth^3 / (diffusivity x viscosity) | Benard 1900, Rayleigh 1916 | M1, H6, H23 | none |
| M20 | **Layers curl up where they slide or stand on their head (Kelvin-Helmholtz, Rayleigh-Taylor).** Wind raises waves on water, and heavy fluid over light fluid falls through in fingers | growth = sqrt(A g k) for heavy over light | Helmholtz 1868, Kelvin 1871, Rayleigh 1883, Taylor 1950 | M1, H6, M17 | G (c, h, e, eps0, me, mp, dm, strong, weak) |
| M21 | **Charged gas hides a charge (Debye).** Free electrons crowd round a charge until nothing of it shows beyond a set distance | distance = sqrt(eps0 k T / (n e^2)) | Debye and Huckel 1923 | B1, H15 | e, eps0 |
| M22 | **Magnetic bottles.** A charge spiraling into a stronger field turns back, which fills belts around worlds with trapped particles | sin^2(angle) / B stays constant | Alfven 1940, Van Allen 1958 | B7, F8 | none |
| M23 | **Squeezed matter pushes back harder (equation of state).** The more a solid or liquid is squeezed, the stiffer it gets | density = density0 (1 + K1 P / K0)^(1 / K1) | Murnaghan 1944, Birch 1947 | U5, H5 | G (h, e, eps0, me, mp) |
| M24 | **Small quakes are common, big ones rare (Gutenberg-Richter).** Each step up in size is about ten times rarer and lets loose about 32 times the energy | log10(count) = a - b M; log10(energy) = 1.5 M + 4.8 | Gutenberg and Richter 1944 | M11, M9 | none |
| M25 | **Rock breaks at a slant (Mohr-Coulomb, Byerlee).** Almost all rocks slide with nearly the same friction, so faults form at about the same angle | sliding stress = 0.6 to 0.85 x pressing stress; angle = 45 - arctan(friction) / 2 | Coulomb 1776, Anderson 1905, Byerlee 1978 | M11 | none |

## Orbits (1)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| O14 | **Jupiter sweeps gaps in the asteroid belt (Kirkwood).** Where an asteroid's year is a simple share of Jupiter's, repeated pulls stretch its orbit until it leaves | distance = a_J x (q / p)^(2/3) | Kirkwood 1866, Wisdom 1983 | O4, O9 | none |

## Tides and spin (3)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| T12 | **A locked moon keeps its tilt (Cassini).** The Moon's axis leans to one side of its orbit at a fixed angle and swings round with it | node rate x sin(lean) = (3/2) n (C - A) / C x sin(tilt) cos(tilt), tilt = lean + orbit tilt | Cassini 1693, Colombo 1966 | T3, T8 | none (G, h, e, eps0, me, mp) |
| T13 | **Shape gives away the inside (Radau-Darwin).** How much a spinning world bulges tells how much of its weight sits at the center | C / (M R^2) = (2/3)(1 - (2/5) sqrt(5 m / (2 f) - 1)) | Radau 1885, Darwin 1899 | T10 | G |
| T14 | **Weight grows toward the poles (Clairaut).** Spin and the bulge make things lighter at the equator | g = g_e (1 + (5 m / 2 - f) sin^2(latitude)) | Clairaut 1743 | T10 | G (h, e, eps0, me, mp) |

## Stars, galaxy and universe (17)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| A28 | **A star holds itself up layer by layer (hydrostatic balance, Lane-Emden).** At every depth the pressure carries the weight above | dP/dr = -G M(r) density / r^2 | Lane 1870, Emden 1907 | H5, H13, R13 | G (c, h, e, eps0, me, mp, dm, strong, weak) |
| A29 | **When a star boils (Schwarzschild).** Where light cannot carry the heat fast enough, gas rises and sinks instead | stirs if d ln T / d ln P > 1 - 1 / g | Schwarzschild 1906 | H9, A15 | none |
| A30 | **Shrinking makes heat (Kelvin-Helmholtz).** A ball of gas that shrinks turns half of what it gains in pull into heat and shines away the rest | time = G M^2 / (R L) | Helmholtz 1854, Kelvin 1862 | A13, L4 | G (c, h, e, eps0, me, mp, dm, strong, weak) |
| A31 | **Small stars are common (initial mass function).** Clouds make many light stars and few heavy ones, in much the same mix everywhere | count ~ mass^(-2.3) above half a Sun, mass^(-1.3) below | Salpeter 1955, Kroupa 2001 | A14 | c, G, h, e, eps0, me, mp (dm, strong, weak) |
| A32 | **The galaxy turns faster inside (Oort).** Stars closer in overtake the Sun and stars farther out fall behind | A = (v / R - dv/dR) / 2; B = -(v / R + dv/dR) / 2 | Oort 1927 | A6 | G |
| A33 | **Heavy galaxies turn fast (Tully-Fisher).** The speed at a galaxy's edge follows from its ordinary mass alone | mass = 47 suns x (speed in km/s)^4 | Tully and Fisher 1977, McGaugh 2012 | E3, A13 | c, G, h, e, eps0, me, mp (dm, strong, weak) |
| A34 | **Black holes match their galaxy's bulge (M-sigma).** The faster the stars of a bulge swarm, the heavier the black hole at its center | mass = 3.1e8 suns x (swarm speed / 200 km/s)^4.4 | Ferrarese and Merritt 2000, Gebhardt et al. 2000, Kormendy and Ho 2013 | A13, A20 | c, G, h, e, eps0, me, mp (dm, strong, weak) |
| A35 | **More gas makes more stars (Kennicutt-Schmidt).** Where gas lies twice as thick, stars form nearly three times as fast | stars made = 2.5e-4 x (gas)^1.4 | Schmidt 1959, Kennicutt 1998 | A14 | c, G, h, e, eps0, me, mp (dm, strong, weak) |
| A36 | **Hot stars light bubbles (Stromgren).** A hot star strips the gas around it out to where atoms heal as fast as they are broken | R = (3 Q / (4 pi n^2 a))^(1/3) | Stromgren 1939 | L30, H15 | c, h, e, eps0, me, mp (G, dm, strong, weak) |
| A37 | **Gas falls in from afar (Bondi).** A mass draws in the gas whose heat cannot carry it away | rate = pi (G M)^2 density / sound^3 | Bondi 1952 | E1, M2 | G, mp |
| A38 | **A weak field stirs a disk (Balbus-Hawley).** A thread of magnetic field between two rings of a disk pulls them apart, so gas can fall in | w^4 - w^2 (k^2 + 2 q) + q (q - 3 W^2) = 0, q = (wave x Alfven speed)^2 | Velikhov 1959, Balbus and Hawley 1991 | M3, E2 | none |
| A39 | **Far things look large again, and very dim (Etherington, Tolman).** Past a certain distance galaxies look bigger the farther they are, because they were closer when the light left | brightness distance = (1 + z)^2 x size distance; glow ~ 1 / (1 + z)^4 | Tolman 1930, Etherington 1933 | A9, A10 | c, H0, Om |
| A40 | **Sound frozen into the sky (baryon acoustic oscillations).** Sound in the hot young universe stopped when it turned clear, and galaxies still sit a little more often that far apart | ruler = integral of sound speed / H dz | Peebles and Yu 1970, Sunyaev and Zeldovich 1970, Eisenstein et al. 2005 | A9, M2, A10 | c, G, h, H0, Om, T0 (e, eps0, me, mp) |
| A41 | **The young universe's heat sets its clock.** While light ruled, the universe cooled with the square root of its age | t = sqrt(90 hbar^3 c^5 / (32 pi^3 G g)) / (k T)^2 | Gamow 1948 | A9, L4 | c, G, h |
| A42 | **Merging masses chirp.** As two dense stars spiral in, their wave rises in pitch at a rate set by one mix of their masses | time left = (5/256)(pi f)^(-8/3)(G Mc / c^3)^(-5/3) | Peters and Mathews 1963, Thorne 1987 | O12, P3 | c, G, H0 |
| A43 | **No star fits near its own horizon (Buchdahl).** Whatever it is made of, a ball that is not a black hole must be wider than 9/8 of its horizon | R > (9/8) x 2 G M / c^2 | Buchdahl 1959 | P3, H5 | c, G |
| A44 | **Hot gas lifts old light (Sunyaev-Zeldovich).** Light of the Big Bang gains energy crossing hot gas, so clusters look dark below one frequency and bright above it | shift = y (x coth(x / 2) - 4), x = h f / k T | Sunyaev and Zeldovich 1970 | L17, L27, A10 | h, T0 |

## Atoms together: molecules, liquids and solids (16)

| Id | Law | Formula | Found by | Rests on | Constants |
| --- | --- | --- | --- | --- | --- |
| Z1 | **Shells fill in order (aufbau, Hund).** Electrons take the lowest free place, and spread out before they pair up, which gives the table of the elements its rows | fill by n + l, then n; 2 (2 l + 1) places each | Bohr 1921, Hund 1925, Madelung 1936 | R5, R7, N2 | none |
| Z2 | **Packed electrons fill a sea (Fermi).** In a metal no two electrons share a place, so the last ones move fast even in the cold | top energy = (hbar^2 / 2 m)(3 pi^2 n)^(2/3) | Fermi 1926, Sommerfeld 1928 | R5, R18 | h, me (e, eps0) |
| Z3 | **Bands and gaps (metals, semiconductors, insulators).** In a crystal only some energies are open to electrons, and the gap between them decides what conducts | n = 2 (2 pi m k T / h^2)^(3/2) e^(-gap / 2 k T) | Bloch 1928, Wilson 1931 | Z2, Z15, H15 | h, me (e, eps0) |
| Z4 | **Best a solar cell can do (Shockley-Queisser).** One kind of cell wastes the light below its gap and the extra energy above it | power = largest V x (light in - light it must give back) | Shockley and Queisser 1961 | Z3, L27, L28 | none (c, G, h, e, eps0, me, mp, dm, strong, weak) |
| Z5 | **What carries charge carries heat (Wiedemann-Franz).** In metals the same electrons carry both, in a fixed ratio | heat conductivity / (conductivity x T) = (pi^2 / 3)(k / e)^2 | Wiedemann and Franz 1853, Lorenz 1872, Sommerfeld 1927 | Z2, B10, H23 | e (h, eps0, me) |
| Z6 | **Cold solids take almost no heat (Debye).** Near absolute zero most shakes of a crystal are frozen out, and its heat capacity falls with the cube of its temperature | C = (12 pi^4 / 5) N k (T / T_D)^3 | Einstein 1907, Debye 1912 | H22, R8, M9 | kB (h, e, eps0, me, mp) |
| Z7 | **Cold metals lose all resistance (superconductivity).** Electrons pair up, drop into one shared wave, and push magnetic fields out | gap = 1.764 k T_c; B = 0 inside | Kamerlingh Onnes 1911, Meissner 1933, Ginzburg and Landau 1950, Bardeen, Cooper and Schrieffer 1957 | Z2, Z13 | none |
| Z8 | **Field comes in packets, and a voltage in a beat (flux quantum, Josephson).** A superconducting ring holds only whole packets of field, and two of them with a voltage between beat like a clock | packet = h / 2e; beat = 2 e V / h | London 1948, Josephson 1962 | Z7, R23 | h, e |
| Z9 | **Sideways voltage (Hall, quantum Hall).** A magnet pushes a current's charges to one side, and in thin cold layers the sideways resistance goes in exact steps | V = I B / (n e t); steps of h / (n e^2) | Hall 1879, von Klitzing 1980 | B7, R7, Z2 | h, e |
| Z10 | **Molecules turn and shake in steps.** A molecule can only turn or shake at certain rates, and each has its own radio and infrared lines | E = (hbar^2 / 2 I) J (J + 1) + hbar w (v + 1/2) | Bjerrum 1912, Mulliken 1926 | R7, N2 | h, mp (e, eps0, me) |
| Z11 | **Heat fights magnets (Curie).** The warmer a weak magnet, the less a field can line it up | magnetization = C B / T | Curie 1895, Langevin 1905 | H15, B14 | h, e, me |
| Z12 | **Magnets go dead when hot (Curie point).** Below one temperature spins line each other up by themselves, above it they do not | magnetization = C B / (T - T_c) | Curie 1895, Weiss 1907, Heisenberg 1928 | Z11, R5 | c, h, e, eps0, me, mp |
| Z13 | **Cold bosons share one wave (Bose-Einstein condensation).** Cooled far enough, particles that may share a place all fall into the lowest one | k T = 2 pi (hbar^2 / m)(n / 2.612)^(2/3) | Bose and Einstein 1924, Cornell and Wieman 1995 | R18, H19 | h, kB, mp (e, eps0, me) |
| Z14 | **Superfluids turn in steps.** A fluid that is one wave can only turn in tiny equal whirls | circulation = n h / m | Onsager 1949, Feynman 1955 | Z13, R18 | h, mp, dm |
| Z15 | **Crystals repeat (Steno, Hauy).** Atoms stacked in a repeating pattern allow only a few kinds of symmetry, so a crystal always shows the same angles | 2 cos(turn) must be a whole number | Steno 1669, Hauy 1784, Mitscherlich 1819, Fedorov 1891 | N5 | none |
| Z16 | **Even neutral atoms pull (van der Waals, London).** The jitter of one atom's electrons sets up a matching jitter in its neighbor, and they pull | energy = -(3/4) I a^2 / r^6 | van der Waals 1873, London 1930 | R7, B1 | h, e, eps0, me |
