"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function createGame(storage) {
  const project = path.join(__dirname, "..");
  const handlers = {};
  const drawnText = [];
  let nextFrame;
  let run;
  const drawing = new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    fillText: text => drawnText.push(text)
  }, {
    get: (target, key) => key in target ? target[key] : () => {},
    set: (target, key, value) => { target[key] = value; return true; }
  });
  const canvas = {
    getContext: () => drawing,
    addEventListener: (type, handler) => { handlers[type] = handler; },
    focus() {}
  };
  const announcement = { textContent: "" };
  const button = {
    hidden: true,
    style: {},
    addEventListener: (type, handler) => { handlers[`button-${type}`] = handler; }
  };
  const elements = { "#game": canvas, "#announcement": announcement, "#play-again": button };
  const context = {
    console: { warn() {} },
    document: { querySelector: selector => elements[selector] },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    innerWidth: 800,
    innerHeight: 600,
    devicePixelRatio: 1,
    requestAnimationFrame: callback => { nextFrame = callback; return 1; },
    cancelAnimationFrame() {},
    addEventListener() {}
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(project, "game-logic.js"), "utf8"), context);
  const createRunState = context.SkyHopGameLogic.createRunState;
  context.SkyHopGameLogic.createRunState = () => { run = createRunState(); return run; };
  const html = fs.readFileSync(path.join(project, "index.html"), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInContext(script, context);

  return {
    button, announcement, drawnText, handlers,
    run: () => run,
    frame: timestamp => nextFrame(timestamp)
  };
}

test("game over shows the combined score, saves the high score, and requires an explicit restart", () => {
  const storage = new Map([["sky-hop-best", "99"], ["sky-hop-best-total", "7"]]);
  const game = createGame(storage);
  const event = { preventDefault() {} };
  game.handlers.pointerdown(event);
  const run = game.run();
  run.score = 3;
  run.coinPoints = 5;
  run.obstacles.push({ type: "island", x: run.plane.x - 15, width: 40, height: 60, tint: 0 });

  game.frame(1000);
  assert.equal(run.state, "over");
  assert.equal(storage.get("sky-hop-best-total"), "8");
  assert.match(game.announcement.textContent, /Score 8: 3 islands and 5 coin points\. High score 8/);
  assert.ok(game.drawnText.includes("SCORE 8  ·  HIGH SCORE 8"));
  assert.equal(game.button.hidden, false);

  game.handlers.pointerdown(event);
  game.handlers.keydown({ ...event, code: "Space" });
  assert.equal(run.state, "over");
  assert.equal(run.score, 3);
  assert.equal(run.coinPoints, 5);

  game.handlers["button-click"]();
  assert.equal(run.state, "playing");
  assert.equal(run.score, 0);
  assert.equal(run.coinPoints, 0);
  assert.equal(game.button.hidden, true);

  const reopened = createGame(storage);
  reopened.handlers.pointerdown(event);
  reopened.frame(1000);
  assert.ok(reopened.drawnText.includes("HIGH SCORE  08"));
});

test("a lower combined score does not replace the high score", () => {
  const storage = new Map([["sky-hop-best-total", "20"]]);
  const game = createGame(storage);
  game.handlers.pointerdown({ preventDefault() {} });
  const run = game.run();
  run.score = 2;
  run.coinPoints = 5;
  run.obstacles.push({ type: "island", x: run.plane.x - 15, width: 40, height: 60, tint: 0 });

  game.frame(1000);

  assert.equal(storage.get("sky-hop-best-total"), "20");
  assert.ok(game.drawnText.includes("SCORE 7  ·  HIGH SCORE 20"));
});
