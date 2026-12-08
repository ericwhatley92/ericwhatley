// sim.js: EWSAT-1, a fictional small satellite in low Earth orbit. Time is in minutes.
// A 90-minute circular orbit with a 35-minute eclipse; one ground station, so commands can only go
// up during a pass of a few minutes. Power, battery temperature and attitude are coupled, which is
// what makes failures cascade: a cold battery won't charge, a saturated wheel can't point the solar
// panels, and a power-starved spacecraft turns things off to survive.

export const PERIOD = 90;                       // minutes per orbit
const W_ORBIT = (2 * Math.PI) / PERIOD;         // rad per minute
const ECLIPSE_HALF = Math.PI * (35 / 90);       // eclipse spans ±this around the anti-sun point
const GS_RATE = (2 * Math.PI) / 1440;           // the ground station turns with the Earth
const PASS_HALF = 0.1;                          // rad: contact when within this of the station
const CAP_WH = 120;

export const LIMITS = {
  soc: { yellow: 35, red: 15 },                 // battery %
  temp: { lo: 0, red: -10, hi: 40 },            // battery °C
  wheel: { yellow: 4500, red: 6000 },           // rpm
};

export const COMMANDS = {
  'payload on': { text: 'Turn the science payload on', run: (s) => { s.payload = true; } },
  'payload off': { text: 'Turn the science payload off (saves 25 W)', run: (s) => { s.payload = false; } },
  'heater auto': { text: 'Battery heater: automatic thermostat', run: (s) => { s.heater = 'auto'; } },
  'heater off': { text: 'Battery heater: force off', run: (s) => { s.heater = 'off'; } },
  'heater backup': { text: 'Switch to the backup heater circuit', run: (s) => { s.heaterCircuit = 'B'; s.say('Backup heater circuit selected.', 'ok'); } },
  'desat': { text: 'Desaturate the reaction wheels (magnetorquers, 15 W for 10 min)', run: (s) => { s.desatLeft = 10; } },
  'tx off': { text: 'Transmitter: only during passes (fix a stuck-on transmitter)', run: (s) => { s.txStuck = false; s.say('Transmitter back to pass-only mode.', 'ok'); } },
  'exit safe': { text: 'Leave safe mode', run: (s) => { if (s.safe) { s.safe = false; s.say('Safe mode exited. Normal operations.', 'ok'); } } },
  'reboot': { text: 'Reboot the flight computer (clears a hung task)', run: (s) => { s.reboot(); } },
  'rollback': { text: 'Roll flight software back to the previous version', run: (s) => { s.rollback(); } },
};

// failures the cascade game throws at you, roughly in order of nastiness
export const FAILURES = {
  heaterStuckOn: { text: 'Battery heater A is stuck on (+18 W, overheating)', fix: 'heater backup', apply: (s) => { s.faults.heaterStuckOn = true; } },
  heaterDead: { text: 'Battery heater A failed open: no heat in eclipse', fix: 'heater backup', apply: (s) => { s.faults.heaterDead = true; } },
  wheelFriction: { text: 'Reaction wheel bearing friction: momentum builds 4× faster, so the magnetorquers run constantly (power)', fix: 'payload off', apply: (s) => { s.faults.wheelFriction = true; } },
  solarString: { text: 'Solar array string failure: 30% less power, permanently', fix: 'payload off', apply: (s) => { s.faults.solarString = true; } },
  txStuck: { text: 'Transmitter stuck on (+12 W all the time)', fix: 'tx off', apply: (s) => { s.txStuck = true; } },
  seu: { text: 'Radiation upset: the flight computer rebooted into safe mode', fix: 'exit safe', apply: (s) => { s.reboot(true); } },
  cellDegraded: { text: 'A battery cell degraded: 25% less capacity', fix: 'payload off', apply: (s) => { s.capacity *= 0.75; s.soc = Math.min(s.soc, 100); } },
  hungTask: { text: 'The attitude control task hung: pointing is drifting', fix: 'reboot', apply: (s) => { s.faults.adcsHung = true; } },
};

export class Sat {
  constructor() {
    this.t = 0; this.theta = 0.3; this.gs = 2.2;
    this.soc = 82; this.capacity = CAP_WH; this.temp = 14; this.wheel = 1200; this.point = 0;
    this.payload = true; this.heater = 'auto'; this.heaterOn = false; this.heaterCircuit = 'A';
    this.autoDesat = true; this.desatLeft = 0; this.safe = false; this.txStuck = false;
    this.faults = {}; this.queue = []; this.sent = []; this.events = []; this.history = [];
    this.science = 0; this.dead = null; this.fsw = { version: '2.0', previous: null, bad: false, abBank: false };
    this.contact = false; this.lastContactEnd = 0;
  }
  say(text, kind = '') { this.events.push({ t: this.t, text, kind }); if (this.events.length > 120) this.events.shift(); }

  get sunlit() {
    // the sun is in the +x direction; eclipse is the arc behind the Earth
    const d = Math.atan2(Math.sin(this.theta - Math.PI), Math.cos(this.theta - Math.PI));
    return Math.abs(d) > ECLIPSE_HALF;
  }
  get gsDelta() { return Math.atan2(Math.sin(this.theta - this.gs), Math.cos(this.theta - this.gs)); }
  // minutes until the next pass starts (searching forward)
  nextPass() {
    if (this.contact) return 0;
    for (let m = 0; m < 400; m += 0.5) {
      const th = this.theta + W_ORBIT * m, g = this.gs + GS_RATE * m;
      if (Math.abs(Math.atan2(Math.sin(th - g), Math.cos(th - g))) < PASS_HALF) return m;
    }
    return null;
  }

  loads() {
    const L = { bus: 30 };
    if (this.heaterOn) L.heater = 18;
    if (this.payload && !this.safe) L.payload = 25;
    if (this.contact || this.txStuck) L.radio = 12;
    if (this.desatLeft > 0) L.magnetorquers = 15;
    return L;
  }
  solar() {
    if (!this.sunlit) return 0;
    const pointing = Math.cos(Math.min(Math.PI / 2, (this.point * Math.PI) / 180));
    return 125 * pointing * (this.faults.solarString ? 0.7 : 1);
  }

  step(dt) {
    if (this.dead) return;
    this.t += dt;
    this.theta = (this.theta + W_ORBIT * dt) % (2 * Math.PI);
    this.gs = (this.gs + GS_RATE * dt) % (2 * Math.PI);

    // ── contact with the ground station
    const inPass = Math.abs(this.gsDelta) < PASS_HALF;
    if (inPass && !this.contact) { this.contact = true; this.passTimer = 0; this.say('Acquisition of signal: ground pass started. Sending queued commands.', 'pass'); }
    if (!inPass && this.contact) { this.contact = false; this.say(`Loss of signal. ${this.queue.length ? `${this.queue.length} command(s) still waiting for the next pass.` : 'Command queue empty.'}`, 'pass'); }
    if (this.contact) {
      this.passTimer += dt;
      while (this.queue.length && this.passTimer >= 0.5) {   // one command every half minute of contact
        this.passTimer -= 0.5;
        const c = this.queue.shift();
        this.execute(c);
      }
    }

    // ── thermal: the battery cools in eclipse, warms in sun, and the heater helps (or hurts)
    const circuitOk = this.heaterCircuit === 'B' || !this.faults.heaterDead;
    const stuck = this.heaterCircuit === 'A' && this.faults.heaterStuckOn;
    if (stuck) this.heaterOn = true;
    else if (!circuitOk || this.heater === 'off') this.heaterOn = false;
    else if (this.temp < 5) this.heaterOn = true;
    else if (this.temp > 12) this.heaterOn = false;
    // sun or shadow, plus the heater, minus what the radiator sheds (more when hotter)
    this.temp += ((this.sunlit ? 0.3 : -0.8) + (this.heaterOn ? 0.9 : 0) - (this.temp - 10) * 0.02) * dt;

    // ── attitude: disturbance torques spin up the wheel; desaturation bleeds momentum off
    const hung = this.faults.adcsHung || (this.fsw.bad && !this.fsw.abBank);
    this.wheel += (this.faults.wheelFriction ? 240 : 60) * dt;
    if (this.autoDesat && this.wheel > 4500 && this.desatLeft <= 0) { this.desatLeft = 10; this.say('Auto desaturation started.', 'ok'); }
    if (this.desatLeft > 0) { this.wheel = Math.max(0, this.wheel - 420 * dt); this.desatLeft -= dt; }
    if (this.wheel >= 6000 || hung) this.point = Math.min(90, this.point + 2.5 * dt);
    else this.point = Math.max(0, this.point - 4 * dt);
    if (this.wheel >= 6000 && !this.satWarned) { this.satWarned = true; this.say('Reaction wheel saturated: the spacecraft can’t hold its pointing. Solar power is falling.', 'bad'); }
    if (this.wheel < 5500) this.satWarned = false;
    this.wheel = Math.min(6000, this.wheel);

    // ── power: solar in, loads out, battery in between. A battery below 0 °C can’t charge.
    const loads = this.loads(), load = Object.values(loads).reduce((a, b) => a + b, 0);
    let net = this.solar() - load;
    if (net > 0 && this.temp < 0) { net = 0; if (!this.coldWarned) { this.coldWarned = true; this.say('Battery below 0 °C: charging is blocked to protect the cells.', 'bad'); } }
    if (this.temp >= 2) this.coldWarned = false;
    this.soc = Math.min(100, this.soc + ((net * dt) / 60 / this.capacity) * 100 * (net > 0 ? 0.95 : 1));
    if (this.payload && !this.safe) this.science += dt;

    // ── automatic protection: the spacecraft saves itself if it has to
    if (this.soc < 15 && !this.safe) { this.safe = true; this.say('Battery under 15%: onboard software entered safe mode and turned the payload off.', 'bad'); }
    if (this.soc <= 0) { this.soc = 0; this.dead = 'The battery ran flat. The flight computer browned out and the spacecraft is silent.'; this.say(this.dead, 'dead'); }
    if (this.temp < -20) { this.dead = 'The battery froze below −20 °C and the cells were damaged beyond use.'; this.say(this.dead, 'dead'); }
    if (this.temp > 60) { this.dead = 'The battery overheated past 60 °C.'; this.say(this.dead, 'dead'); }

    this.history.push({ t: this.t, soc: this.soc, temp: this.temp, wheel: this.wheel, solar: this.solar(), load, sunlit: this.sunlit, contact: this.contact });
    if (this.history.length > 1200) this.history.shift();
  }

  enqueue(cmd) {
    if (this.dead) return;
    this.queue.push(cmd);
    if (this.contact) this.say(`Queued “${cmd.label ?? cmd}”: we’re in a pass, it goes up right away.`, '');
  }
  execute(c) {
    if (c.type === 'upload') return this.install(c);
    const def = COMMANDS[c];
    if (!def) return;
    def.run(this);
    this.sent.push({ t: this.t, cmd: c });
    this.say(`Executed: ${def.text}.`, 'cmd');
  }

  reboot(fromUpset = false) {
    this.faults.adcsHung = false;
    this.safe = true; this.desatLeft = 0;
    this.say(fromUpset ? 'Computer rebooted after a radiation upset. Safe mode: payload off until you command otherwise.' : 'Flight computer rebooted. Hung tasks cleared. It comes back up in safe mode.', fromUpset ? 'bad' : 'cmd');
  }

  // ── flight software updates: what the ground checked decides what can go wrong in orbit
  install(c) {
    const { checks, defect } = c;
    if (!checks.sign) { this.say('Upload rejected: the image isn’t signed, and secure boot only runs signed software. Nothing changed.', 'bad'); return; }
    this.fsw.previous = this.fsw.version;
    this.fsw.version = c.version;
    this.fsw.abBank = !!checks.ab;
    if (defect) {
      this.fsw.bad = true;
      if (checks.ab) { this.fsw.version = this.fsw.previous; this.fsw.bad = false; this.say(`FSW ${c.version} crashed its attitude task on first boot. The watchdog fell back to the other memory bank (${this.fsw.previous}). Spacecraft fine; the build needs fixing.`, 'warn'); }
      else this.say(`FSW ${c.version} is running, and its attitude task crashes on flight hardware. Pointing is drifting. Roll back at the next pass.`, 'bad');
    } else this.say(`FSW ${c.version} installed and verified. Signature checked by secure boot before it ran.`, 'ok');
    this.onInstall?.(!defect);
  }
  rollback() {
    if (!this.fsw.previous) { this.say('Nothing to roll back to.', ''); return; }
    this.say(`Rolled back from ${this.fsw.version} to ${this.fsw.previous}.`, 'ok');
    this.fsw.version = this.fsw.previous; this.fsw.previous = null; this.fsw.bad = false;
  }
}
