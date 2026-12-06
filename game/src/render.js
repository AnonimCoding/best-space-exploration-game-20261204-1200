// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 chart
// is scaled to fit the window and centred, the margin filled with deep space. Planets are
// painted as places, not dots: lava cracks, oceans, rings, a derelict station and an anomaly
// that hums. Canvas text for the HUD, the log and the panels. Numbers are rebuilt only when
// they change, so a frame allocates almost nothing.
import { FIELD, FONT, MAP, PALETTE, SCAN, SHIP, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 148, line: 32, bottom: 72 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** A stable hash of a short string, for placing a planet's features the same way every run. */
function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fuelLabel = cachedLabel('FUEL ');
  const dataLabel = cachedLabel('DATA ');
  const timeLabel = cachedLabel('T+ ');
  const surveyLabel = cachedLabel('SURVEY ');
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const particles = [];

  // The starfield is dealt once at boot: three depths of stars, each with a twinkle phase.
  const stars = [];
  for (let index = 0; index < 150; index += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: random() < 0.85 ? 1 : 2,
      base: 0.35 + random() * 0.55,
      phase: random() * Math.PI * 2,
      speed: 0.5 + random() * 1.5,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function drawBackdrop(now) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, '#0a0f22');
    gradient.addColorStop(0.6, '#070b1a');
    gradient.addColorStop(1, '#05070f');
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Two nebulae, fixed in the sky, and the Ember star burning in the corner.
    let nebula = context.createRadialGradient(980, 120, 10, 980, 120, 320);
    nebula.addColorStop(0, PALETTE.nebulaA);
    nebula.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = nebula;
    context.fillRect(620, -160, 720, 560);
    nebula = context.createRadialGradient(240, 600, 10, 240, 600, 300);
    nebula.addColorStop(0, PALETTE.nebulaB);
    nebula.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = nebula;
    context.fillRect(-60, 300, 600, 420);

    const ember = context.createRadialGradient(78, 72, 4, 78, 72, 150);
    ember.addColorStop(0, 'rgba(255, 214, 140, 0.95)');
    ember.addColorStop(0.25, 'rgba(255, 150, 60, 0.55)');
    ember.addColorStop(1, 'rgba(255, 120, 40, 0)');
    context.fillStyle = ember;
    context.fillRect(-72, -78, 300, 300);
    context.fillStyle = '#ffe9b0';
    context.beginPath();
    context.arc(78, 72, 16, 0, Math.PI * 2);
    context.fill();
    text('EMBER', 78, 108, 13, PALETTE.muted, 'center');

    for (const star of stars) {
      const alpha = star.base + 0.25 * Math.sin(now * 0.001 * star.speed + star.phase);
      context.fillStyle = `rgba(232, 236, 255, ${Math.max(0.1, alpha)})`;
      context.fillRect(star.x, star.y, star.size, star.size);
    }
  }

  function drawSite(site, now) {
    const palette = site.palette;
    context.save();
    context.translate(site.x, site.y);
    if (site.kind === 'ringed') {
      context.strokeStyle = palette.accent;
      context.globalAlpha = 0.75;
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(0, 0, site.radius + 26, (site.radius + 26) * 0.28, -0.35, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
    if (site.kind === 'anomaly') {
      const pulse = 1 + 0.12 * Math.sin(now * 0.002);
      context.strokeStyle = palette.glow;
      context.globalAlpha = 0.5;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, site.radius * pulse + 14, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(0, 0, (site.radius + 26) * pulse, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
    // Body: base disc, land blobs placed by the name's hash, a lit rim on the Ember side.
    context.fillStyle = palette.base;
    context.beginPath();
    context.arc(0, 0, site.radius, 0, Math.PI * 2);
    context.fill();
    const seed = hashString(site.id);
    let blob = seed;
    const nextBlob = () => {
      blob = (Math.imul(blob, 1664525) + 1013904223) >>> 0;
      return blob / 4294967296;
    };
    context.fillStyle = palette.land;
    for (let index = 0; index < 7; index += 1) {
      const angle = nextBlob() * Math.PI * 2;
      const distance = nextBlob() * site.radius * 0.55;
      const size = site.radius * (0.16 + nextBlob() * 0.2);
      context.beginPath();
      context.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, size, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = palette.glow;
    context.globalAlpha = 0.8;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, site.radius - 1, Math.PI * 0.9, Math.PI * 1.9);
    context.stroke();
    context.globalAlpha = 1;
    // Night side, away from the Ember star in the corner.
    context.fillStyle = 'rgba(2, 4, 12, 0.35)';
    context.beginPath();
    context.arc(0, 0, site.radius, -Math.PI * 0.25, Math.PI * 0.75);
    context.arc(0, 0, site.radius * 0.82, Math.PI * 0.75, -Math.PI * 0.25, true);
    context.closePath();
    context.fill();

    if (site.kind === 'station') {
      context.fillStyle = palette.land;
      context.fillRect(-26, -4, 52, 8);
      context.fillRect(-4, -26, 8, 52);
      context.fillStyle = palette.accent;
      context.beginPath();
      context.arc(0, 0, 7, 0, Math.PI * 2);
      context.fill();
      if (Math.floor(now / 500) % 2 === 0) {
        context.fillStyle = '#ff5a5a';
        context.beginPath();
        context.arc(20, -20, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();

    // Name and survey state, always legible against the dark.
    text(site.name.toUpperCase(), site.x, site.y - site.radius - 10, 15, PALETTE.text, 'center', '600 ');
    text(
      site.surveyed ? '◆ SURVEYED' : '○ UNSURVEYED',
      site.x, site.y + site.radius + 18, 12, site.surveyed ? PALETTE.scan : PALETTE.muted, 'center',
    );
  }

  function drawStation(state, now) {
    const docked = state.docked;
    context.save();
    context.translate(STATION.x, STATION.y);
    if (docked) {
      context.strokeStyle = 'rgba(125, 219, 143, 0.5)';
      context.setLineDash([6, 6]);
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, STATION.dockRange, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    context.fillStyle = '#2a3a5e';
    context.beginPath();
    context.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8fa3cc';
    for (let arm = 0; arm < 3; arm += 1) {
      const angle = (arm * Math.PI * 2) / 3 + Math.PI / 6;
      context.fillRect(Math.cos(angle) * STATION.radius - 4, Math.sin(angle) * STATION.radius - 4, 8, 8);
    }
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(0, 0, 7, 0, Math.PI * 2);
    context.fill();
    if (Math.floor(now / 700) % 2 === 0) {
      context.fillStyle = '#7ddb8f';
      context.beginPath();
      context.arc(0, -STATION.radius - 6, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    text('HELIOS STATION', STATION.x, STATION.y + STATION.radius + 18, 13, PALETTE.text, 'center', '600 ');
    text(docked ? 'REFUELLING…' : 'HOME — DOCK TO REFUEL', STATION.x, STATION.y + STATION.radius + 34, 11, docked ? PALETTE.scan : PALETTE.muted, 'center');
  }

  function drawRocks(state) {
    for (const rock of state.rocks) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.angle);
      context.fillStyle = PALETTE.rock;
      context.strokeStyle = PALETTE.rockDark;
      context.lineWidth = 2;
      context.beginPath();
      for (let index = 0; index < rock.points.length; index += 1) {
        const angle = (index / rock.points.length) * Math.PI * 2;
        const radius = rock.radius * rock.points[index];
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.restore();
    }
  }

  function drawShip(state, now) {
    const ship = state.ship;
    if (ship.invulnerable === 0 || Math.floor(now / 100) % 2 === 0) {
      context.save();
      context.translate(ship.x, ship.y);
      context.rotate(ship.angle);
      if (ship.thrusting) {
        const flicker = 8 + Math.sin(now * 0.05) * 4 + Math.random() * 3;
        context.fillStyle = 'rgba(255, 170, 60, 0.9)';
        context.beginPath();
        context.moveTo(-11, 5);
        context.lineTo(-20 - flicker, 0);
        context.lineTo(-11, -5);
        context.closePath();
        context.fill();
      }
      context.fillStyle = PALETTE.ship;
      context.beginPath();
      context.moveTo(18, 0);
      context.lineTo(-12, 10);
      context.lineTo(-6, 0);
      context.lineTo(-12, -10);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.shipTrim;
      context.beginPath();
      context.moveTo(14, 0);
      context.lineTo(-4, 4);
      context.lineTo(-4, -4);
      context.closePath();
      context.fill();
      context.fillStyle = '#0a0f22';
      context.beginPath();
      context.arc(6, 0, 3, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Exhaust motes, shed while the engine burns.
    if (ship.thrusting) {
      for (let index = 0; index < 2; index += 1) {
        particles.push({
          x: ship.x - Math.cos(ship.angle) * 16 + (Math.random() - 0.5) * 6,
          y: ship.y - Math.sin(ship.angle) * 16 + (Math.random() - 0.5) * 6,
          life: 22,
        });
      }
    }
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const mote = particles[index];
      mote.life -= 1;
      if (mote.life <= 0) {
        particles.splice(index, 1);
        continue;
      }
      context.fillStyle = `rgba(255, 170, 60, ${mote.life / 30})`;
      context.fillRect(mote.x, mote.y, 2, 2);
    }
  }

  function drawScanRing(state, now) {
    const target = state.scanTarget;
    if (target === null) {
      // Invite the player: a dashed ring around the nearest site in reach.
      for (const site of state.sites) {
        if (site.surveyed) continue;
        const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y) - site.radius;
        if (d < SCAN.rangeExtra) {
          context.strokeStyle = 'rgba(125, 219, 143, 0.6)';
          context.setLineDash([8, 8]);
          context.lineWidth = 2;
          context.beginPath();
          context.arc(site.x, site.y, site.radius + SCAN.rangeExtra, 0, Math.PI * 2);
          context.stroke();
          context.setLineDash([]);
          text('PRESS E TO SCAN', site.x, site.y - site.radius - SCAN.rangeExtra - 6, 13, PALETTE.scan, 'center', '600 ');
          break;
        }
      }
      return;
    }
    const progress = state.scanProgress / SCAN.channelSeconds;
    context.strokeStyle = PALETTE.scan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(target.x, target.y, target.radius + 18, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    context.stroke();
    const pulse = 1 + 0.1 * Math.sin(now * 0.008);
    context.strokeStyle = 'rgba(125, 219, 143, 0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(target.x, target.y, (target.radius + SCAN.rangeExtra) * pulse, 0, Math.PI * 2);
    context.stroke();
    text(`SCANNING… ${Math.floor(progress * 100)}%`, target.x, target.y - target.radius - SCAN.rangeExtra - 6, 13, PALETTE.scan, 'center', '600 ');
  }

  function drawHud(state, surveyed) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, FIELD.hudHeight - 1, FIELD.width, 1);

    // Fuel bar, data, and the mission clock on the left and right; the goal in the middle.
    const ship = state.ship;
    text('FUEL', 24, 24, 14, PALETTE.muted, 'left', '600 ');
    const barX = 78;
    const barWidth = 170;
    context.fillStyle = '#1a2338';
    roundRect(barX, 12, barWidth, 16, 4);
    context.fill();
    const fuelRatio = ship.fuel / SHIP.fuelMax;
    context.fillStyle = fuelRatio < 0.25 ? PALETTE.fuelLow : PALETTE.fuel;
    if (fuelRatio > 0) {
      roundRect(barX, 12, Math.max(8, barWidth * fuelRatio), 16, 4);
      context.fill();
    }
    text(fuelLabel(Math.floor(ship.fuel)), barX + barWidth + 10, 24, 14, PALETTE.text, 'left');
    text(dataLabel(state.data), 330, 24, 14, PALETTE.data, 'left', '600 ');
    text(surveyLabel(`${surveyed}/6`), 470, 24, 14, PALETTE.gold, 'left', '600 ');
    text('EMBER REACH', FIELD.width / 2, 24, 15, PALETTE.text, 'center', '600 ');
    text('SURVEY THE EMBER REACH', FIELD.width / 2, 44, 11, PALETTE.muted, 'center');
    text(timeLabel(`${String(Math.floor(state.elapsed / 60)).padStart(2, '0')}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`), FIELD.width - 24, 24, 14, PALETTE.text, 'right');
    const hullX = FIELD.width - 150;
    text('HULL', hullX - 10, 24, 14, PALETTE.muted, 'right', '600 ');
    for (let hull = 0; hull < SHIP.hullMax; hull += 1) {
      context.fillStyle = hull < ship.hull ? PALETTE.hull : '#2a3040';
      const x = hullX + hull * 22;
      context.beginPath();
      context.moveTo(x + 7, 12);
      context.lineTo(x + 14, 26);
      context.lineTo(x, 26);
      context.closePath();
      context.fill();
    }
  }

  function drawLog(state) {
    const top = FIELD.height - FIELD.logHeight;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, top, FIELD.width, FIELD.logHeight);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, top, FIELD.width, 1);
    text('SURVEY LOG', 24, top + 24, 13, PALETTE.gold, 'left', '600 ');
    const entries = state.log.slice(-3);
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      text(entry.time, 24, top + 48 + index * 20, 13, PALETTE.muted, 'left');
      text(entry.text, 82, top + 48 + index * 20, 13, PALETTE.text, 'left');
    }
    // The next decision, spelled out: the nearest site still uncharted.
    let nearest = null;
    let nearestDistance = Infinity;
    for (const site of state.sites) {
      if (site.surveyed) continue;
      const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
      if (d < nearestDistance) {
        nearest = site;
        nearestDistance = d;
      }
    }
    if (nearest !== null) {
      const direction = nearest.x >= state.ship.x ? '→' : '←';
      text('NEXT', FIELD.width - 330, top + 24, 13, PALETTE.muted, 'left', '600 ');
      text(`${nearest.name}  ${Math.round(nearestDistance)}u ${direction}  +${nearest.data} data`, FIELD.width - 330, top + 48, 14, PALETTE.text, 'left');
      text(nearest.cache ? `Ice cache there: +${nearest.cache} fuel` : 'No fuel there — plan the burn', FIELD.width - 330, top + 68, 12, PALETTE.muted, 'left');
    } else {
      text('ALL SITES SURVEYED', FIELD.width - 330, top + 48, 14, PALETTE.scan, 'left', '600 ');
    }
  }

  function drawBanner(state) {
    const banner = state.banner;
    if (banner === null || state.elapsed > banner.until) return;
    const fade = Math.min(1, (banner.until - state.elapsed) / 0.5);
    context.globalAlpha = fade;
    context.fillStyle = 'rgba(20, 16, 4, 0.9)';
    roundRect(FIELD.width / 2 - 320, 66, 640, 64, 8);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 1;
    roundRect(FIELD.width / 2 - 320, 66, 640, 64, 8);
    context.stroke();
    text(banner.title, FIELD.width / 2, 92, 20, PALETTE.gold, 'center', '700 ');
    text(banner.sub, FIELD.width / 2, 118, 14, PALETTE.text, 'center');
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2 - 46;
    context.fillStyle = 'rgba(8, 12, 26, 0.92)';
    roundRect(x, y, PANEL.width, height, 10);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(x, y, PANEL.width, height, 10);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, accent || PALETTE.text, 'center', '700 ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: the chart, then the HUD, the log, and a panel for the screen. */
  function draw(state, screen, best, score) {
    const now = performance.now();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop(now);
    for (const site of state.sites) drawSite(site, now);
    drawStation(state, now);
    drawRocks(state);
    drawShip(state, now);
    const surveyed = state.sites.filter((site) => site.surveyed).length;
    if (screen === SCREEN_TITLE) {
      drawHud(state, surveyed);
      drawLog(state);
      drawPanel('EMBER REACH', [
        'Survey all six sites of the Ember Reach before your tanks run dry.',
        'Thrust with WASD or arrow keys. Scan with E when a site is in range.',
        'Dock at Helios Station to refuel. The belt eats hull. The far sites pay best.',
        '',
        best > 0 ? bestLabel(best) : 'No survey on record yet.',
      ], 'Press Space or click to launch', PALETTE.gold);
      return;
    }
    drawHud(state, surveyed);
    drawLog(state);
    drawScanRing(state, now);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The Reach will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const reason = state.outcome === 'stranded'
        ? 'Out of fuel, adrift, far from home.'
        : 'Hull torn apart in the belt.';
      const finalScore = score || { total: state.data };
      drawPanel('MISSION LOST', [
        reason,
        `Data recovered: ${state.data}   Sites surveyed: ${surveyed}/6`,
        scoreLabel(finalScore.total),
        best > 0 ? bestLabel(best) : '',
      ].filter((line) => line !== ''), 'Press Space or click to fly again', PALETTE.hull);
    } else if (screen === SCREEN_WIN) {
      const finalScore = score || { total: state.data };
      drawPanel('THE REACH IS CHARTED', [
        'Every site surveyed. Helios Station is already telling the story.',
        `Survey data: ${finalScore.data}`,
        `Time bonus: ${finalScore.timeBonus}   Fuel bonus: ${finalScore.fuelBonus}   Hull bonus: ${finalScore.hullBonus}`,
        scoreLabel(finalScore.total),
        best > 0 ? bestLabel(best) : '',
      ].filter((line) => line !== ''), 'Press Space or click to fly again', PALETTE.gold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
