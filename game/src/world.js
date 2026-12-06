// The game's rules and state, with no drawing and no browser in it: the survey ship and its
// drift, the six sites worth reaching, the asteroid belt, fuel, hull, scanning and the log.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the log's short strings.
import { ASTEROIDS, FIELD, MAP, SCAN, SCORE, SHIP, SITES, STATION } from './config.js';
import { range } from './random.js';

export const EVENT_DISCOVER = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function createWorld(random) {
  const ship = {
    x: STATION.x, y: STATION.y - 56, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0, thrusting: false,
  };
  const sites = SITES.map((site) => ({ ...site, surveyed: false }));
  const rocks = [];
  for (let index = 0; index < ASTEROIDS.count; index += 1) {
    const radius = range(random, ASTEROIDS.minRadius, ASTEROIDS.maxRadius);
    const points = [];
    const corners = 7 + Math.floor(random() * 3);
    for (let corner = 0; corner < corners; corner += 1) {
      points.push(range(random, 0.7, 1.15));
    }
    rocks.push({
      x: range(random, ASTEROIDS.band.x0, ASTEROIDS.band.x1),
      y: range(random, ASTEROIDS.band.y0, ASTEROIDS.band.y1),
      vx: range(random, -ASTEROIDS.maxSpeed, ASTEROIDS.maxSpeed),
      vy: range(random, -ASTEROIDS.maxSpeed * 0.5, ASTEROIDS.maxSpeed * 0.5),
      radius, points, spin: range(random, -0.6, 0.6), angle: range(random, 0, Math.PI * 2),
    });
  }
  const log = [];
  const state = {
    ship, sites, rocks, log,
    data: 0, elapsed: 0, outcome: null,
    scanTarget: null, scanProgress: 0,
    banner: null, docked: false, stranded: false,
  };

  function addLog(text) {
    log.push({ time: clock(state.elapsed), text });
    if (log.length > 12) log.shift();
  }

  function reset() {
    ship.x = STATION.x;
    ship.y = STATION.y - 56;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    ship.thrusting = false;
    for (const site of sites) site.surveyed = false;
    log.length = 0;
    state.data = 0;
    state.elapsed = 0;
    state.outcome = null;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.banner = null;
    state.docked = false;
    state.stranded = false;
    addLog('Launch from Helios Station. Survey all six sites.');
  }

  function nearestScannable() {
    let best = null;
    let bestDistance = Infinity;
    for (const site of sites) {
      if (site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < SCAN.rangeExtra && d < bestDistance) {
        best = site;
        bestDistance = d;
      }
    }
    return best;
  }

  function surveyedCount() {
    let count = 0;
    for (const site of sites) if (site.surveyed) count += 1;
    return count;
  }

  /** The final score once the mission ends, with each part named. */
  function finalScore() {
    const timeBonus = Math.max(0, SCORE.timeBonusCap - Math.floor(state.elapsed));
    const fuelBonus = Math.floor(ship.fuel) * SCORE.fuelBonusPerUnit;
    const hullBonus = ship.hull * SCORE.hullBonusPerHull;
    return {
      data: state.data, timeBonus, fuelBonus, hullBonus,
      total: state.data + timeBonus + fuelBonus + hullBonus,
    };
  }

  function driftRocks(dt) {
    for (const rock of rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < MAP.left - 40) rock.x = MAP.right + 40;
      else if (rock.x > MAP.right + 40) rock.x = MAP.left - 40;
      if (rock.y < MAP.top - 40) rock.y = MAP.bottom + 40;
      else if (rock.y > MAP.bottom + 40) rock.y = MAP.top - 40;
    }
  }

  /**
   * One fixed step. `thrust` is {x, y} in [-1, 1]. `scanPressed` starts a survey channel.
   * With `harmless` set (the title screen's backdrop) the rocks drift and nothing else happens.
   */
  function step(dt, thrust, scanPressed, harmless) {
    if (harmless) {
      driftRocks(dt);
      return 0;
    }
    let events = 0;
    state.elapsed += dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Thrust burns fuel and bends the drift; without it the ship keeps its velocity.
    const thrusting = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      ship.vx += thrust.x * SHIP.accel * dt;
      ship.vy += thrust.y * SHIP.accel * dt;
      ship.angle = Math.atan2(thrust.y, thrust.x);
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
    } else if (ship.vx !== 0 || ship.vy !== 0) {
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < MAP.left + SHIP.radius) { ship.x = MAP.left + SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > MAP.right - SHIP.radius) { ship.x = MAP.right - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < MAP.top + SHIP.radius) { ship.y = MAP.top + SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > MAP.bottom - SHIP.radius) { ship.y = MAP.bottom - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }

    driftRocks(dt);

    // Docking at Helios Station refills the tanks; leaving again costs nothing but time.
    const stationDistance = distance(ship.x, ship.y, STATION.x, STATION.y);
    const docked = stationDistance < STATION.dockRange;
    if (docked && !state.docked) addLog('Docked at Helios Station. Tanks refilling.');
    state.docked = docked;
    if (docked && ship.fuel < SHIP.fuelMax) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.refuelPerSecond * dt);
    }

    // Rocks hit hard: one hull, a shove, and a short blink of invulnerability.
    if (ship.invulnerable === 0) {
      for (const rock of rocks) {
        if (distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
          ship.hull -= 1;
          ship.invulnerable = SHIP.invulnerable;
          const push = Math.max(1, distance(ship.x, ship.y, rock.x, rock.y));
          ship.vx += ((ship.x - rock.x) / push) * 220;
          ship.vy += ((ship.y - rock.y) / push) * 220;
          addLog(`Hull strike in the belt. Hull ${ship.hull}/${SHIP.hullMax}.`);
          events |= EVENT_HIT;
          if (ship.hull <= 0) {
            state.outcome = 'destroyed';
            events |= EVENT_OVER;
            return events;
          }
          break;
        }
      }
    }

    // Surveying: hold the channel inside a site's scan ring and its story comes out.
    if (state.scanTarget !== null) {
      const target = state.scanTarget;
      if (target.surveyed || distance(ship.x, ship.y, target.x, target.y) > target.radius + SCAN.rangeExtra) {
        state.scanTarget = null;
        state.scanProgress = 0;
      } else {
        state.scanProgress += dt;
        if (state.scanProgress >= SCAN.channelSeconds) {
          target.surveyed = true;
          state.data += target.data;
          state.scanTarget = null;
          state.scanProgress = 0;
          let extra = '';
          if (target.cache) {
            ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + target.cache);
            extra = ` Ice mined: +${target.cache} fuel.`;
          }
          addLog(`Surveyed ${target.name}: ${target.blurb} +${target.data} data.${extra}`);
          state.banner = {
            title: `DISCOVERED — ${target.name}`,
            sub: `${target.blurb} +${target.data} data${target.cache ? `, +${target.cache} fuel` : ''}`,
            until: state.elapsed + 2.5,
          };
          events |= EVENT_DISCOVER;
          if (surveyedCount() === sites.length) {
            state.outcome = 'complete';
            events |= EVENT_WIN;
            return events;
          }
        }
      }
    } else if (scanPressed) {
      const target = nearestScannable();
      if (target !== null && ship.fuel >= SCAN.fuelCost) {
        ship.fuel -= SCAN.fuelCost;
        state.scanTarget = target;
        state.scanProgress = 0;
      }
    }

    // Out of fuel and barely moving, far from home: the Reach keeps the ship.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (ship.fuel <= 0 && speed < 5 && !docked) {
      state.outcome = 'stranded';
      state.stranded = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, surveyedCount, finalScore };
}
