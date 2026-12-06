// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (seek the nearest uncharted site,
// hold still while a scan channels, dodge the rocks it can see), so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { FIELD, SCAN, SHIP, STATION, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const SURVEY_SECONDS = 60;
const END_LIMIT_SECONDS = 400;
const CRUISE = 260;
const ROCK_LOOKAHEAD = 90;

/** The thrust that steers the ship toward `target` at cruise speed, dodging nearby rocks. */
function autopilot(state, target) {
  const ship = state.ship;
  let desiredX = 0;
  let desiredY = 0;
  if (target !== null) {
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const distance = Math.hypot(dx, dy) || 1;
    // Brake inside the last stretch so the ship settles into scan range, not past it.
    const speed = Math.min(CRUISE, distance * 1.2);
    desiredX = (dx / distance) * speed;
    desiredY = (dy / distance) * speed;
  }
  // Push away from any rock close ahead: the belt is crossed often, and a straight line
  // through it costs hull.
  for (const rock of state.rocks) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const distance = Math.hypot(dx, dy);
    const clearance = rock.radius + SHIP.radius + 26;
    if (distance < ROCK_LOOKAHEAD + rock.radius && distance > 0.01) {
      const push = (1 - distance / (ROCK_LOOKAHEAD + rock.radius)) * 320;
      desiredX += (dx / distance) * push;
      desiredY += (dy / distance) * push;
    }
  }
  let thrustX = desiredX - ship.vx;
  let thrustY = desiredY - ship.vy;
  const magnitude = Math.hypot(thrustX, thrustY);
  if (magnitude < 12) return { x: 0, y: 0 };
  return { x: thrustX / magnitude, y: thrustY / magnitude };
}

/** The nearest site still uncharted, or the station when the tanks are nearly dry. */
function pickTarget(state) {
  const ship = state.ship;
  if (ship.fuel < 28 && !state.docked) {
    for (const site of state.sites) {
      if (!site.surveyed && site.cache) return site;
    }
    return STATION;
  }
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d < bestDistance) {
      best = site;
      bestDistance = d;
    }
  }
  return best;
}

function inScanRange(state, site) {
  return Math.hypot(state.ship.x - site.x, state.ship.y - site.y) < site.radius + SCAN.rangeExtra;
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    // Park the ship where the title panel does not cover it: holding beside home station.
    world.state.ship.x = 710;
    world.state.ship.y = 545;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'survey' ? SURVEY_SECONDS : PLAY_SECONDS;
  const wantSurveyed = name === 'survey' ? 3 : name === 'end' ? 6 : 0;
  let events = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    const state = world.state;
    let thrust = { x: 0, y: 0 };
    let scanPressed = false;
    if (state.scanTarget !== null) {
      thrust = autopilot(state, state.scanTarget);
    } else {
      const target = pickTarget(state);
      if (target !== null && target !== STATION) {
        if (inScanRange(state, target)) scanPressed = true;
        else thrust = autopilot(state, target);
      } else if (target === STATION) {
        thrust = autopilot(state, STATION);
      }
    }
    events = world.step(STEP, thrust, scanPressed, false);
    if (events & EVENT_WIN) break;
    if (events & EVENT_OVER) break;
    if (wantSurveyed > 0 && world.surveyedCount() >= wantSurveyed) break;
  }
  const state = world.state;
  if (state.outcome === 'complete') {
    return { screen: SCREEN_WIN, best: world.finalScore().total };
  }
  if (state.outcome !== null) {
    return { screen: SCREEN_OVER, best: state.data };
  }
  return { screen: SCREEN_PLAY, best: state.data };
}
