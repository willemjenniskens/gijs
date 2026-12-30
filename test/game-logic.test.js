"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const gameLogic = require("../game-logic.js");

test("silver coins are worth one point and Willem is worth five", () => {
  for (const name of ["Fiene", "Gijs", "Eef"]) {
    assert.equal(gameLogic.coinValue(name), 1);
  }
  assert.equal(gameLogic.coinValue("Willem"), 5);
});

test("collecting silver and gold coins adds their values to the run", () => {
  const run = gameLogic.createRunState();

  assert.equal(gameLogic.collectCoin(run, { name: "Gijs" }), 1);
  assert.equal(gameLogic.collectCoin(run, { name: "Willem" }), 6);
});

test("hopping raises the plane before gravity slows and lowers it", () => {
  const plane = { height: 0, velocity: 0 };

  gameLogic.hop(plane);
  assert.equal(plane.velocity, 560);

  gameLogic.updatePlane(plane, 0.1, 500);
  assert.equal(plane.height, 41.5);
  assert.equal(plane.velocity, 415);

  gameLogic.updatePlane(plane, 0.1, 500);
  assert.equal(plane.height, 68.5);
  assert.equal(plane.velocity, 270);
});

test("colliding with an obstacle ends the active run", () => {
  const run = gameLogic.createRunState();
  gameLogic.startRun(run);

  const planeBounds = { left: 10, right: 30, top: 10, bottom: 30 };
  const obstacleBounds = { left: 25, right: 45, top: 20, bottom: 40 };
  const distantObstacle = { left: 45, right: 65, top: 20, bottom: 40 };

  assert.equal(gameLogic.hitObstacle(run, planeBounds, distantObstacle), false);
  assert.equal(run.state, "playing");
  assert.equal(gameLogic.hitObstacle(run, planeBounds, obstacleBounds), true);
  assert.equal(run.state, "over");
});

test("starting a run resets its scores, objects, timers, and flight", () => {
  const run = gameLogic.createRunState();
  run.score = 8;
  run.coinPoints = 11;
  run.elapsed = 4;
  run.spawnIn = 0;
  run.spawnCount = 6;
  run.coinSpawnIn = 0;
  run.obstacles.push({ type: "island" });
  run.coins.push({ name: "Willem", value: 5 });
  run.plane.height = 100;
  run.plane.velocity = -25;

  gameLogic.startRun(run);

  assert.equal(run.state, "playing");
  assert.equal(run.score, 0);
  assert.equal(run.coinPoints, 0);
  assert.equal(run.elapsed, 0);
  assert.equal(run.spawnIn, 1.05);
  assert.equal(run.spawnCount, 0);
  assert.equal(run.coinSpawnIn, 1.5);
  assert.deepEqual(run.obstacles, []);
  assert.deepEqual(run.coins, []);
  assert.equal(run.plane.height, 0);
  assert.equal(run.plane.velocity, 0);
});
