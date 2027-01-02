'use strict';
// The app's physics for a planet that crosses in front of its star (law L9: a body in the way cuts light), and the app's clock.
// Numbers about the planet and the star come in from the graph. Nothing about any one star is kept here.
const RSUN_KM = 695700, RJUP_KM = 71492, AU_KM = 149597870.7; // IAU 2015 nominal radii, IAU 2012 astronomical unit
// The app's own rule for "today": the clock on this computer, at one simulated day per day.
const nowJD = (ms = Date.now()) => ms / 864e5 + 2440587.5;
const day = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
// How big a dip, and for how long. It treats the orbit as round and the star's face as evenly bright. A real star is brighter in the
// middle, so a planet that crosses near the middle hides a little more light than this says.
function crossing({ planet_radius_rjup, star_radius_rsun, a_au, i_deg, period_d }) {
  const given = { planet_radius_rjup, star_radius_rsun, a_au, i_deg, period_d }, gone = Object.keys(given).filter((k) => !(given[k] > 0)); if (gone.length) return { gap: 'The graph has no ' + gone.join(', ') + ', so the app can\'t work out the crossing.' };
  const k = planet_radius_rjup * RJUP_KM / (star_radius_rsun * RSUN_KM), far = a_au * AU_KM / (star_radius_rsun * RSUN_KM), i = i_deg * Math.PI / 180, b = Math.abs(far * Math.cos(i));
  if (b >= 1 + k) return { gap: 'With this tilt the planet passes above or below the star and hides nothing.' };
  const across = (s) => (s <= 0 ? 0 : period_d / Math.PI * Math.asin(Math.min(1, Math.sqrt(s) / (far * Math.sin(i)))) * 24);
  return { dip_percent: k * k * 100, whole_planet_in_front: b <= 1 - k, hours_first_to_last_touch: across((1 + k) ** 2 - b * b), hours_fully_in_front: b < 1 - k ? across((1 - k) ** 2 - b * b) : 0, how_far_from_the_middle: b };
}
module.exports = { crossing, nowJD, day, RSUN_KM, RJUP_KM, AU_KM };
