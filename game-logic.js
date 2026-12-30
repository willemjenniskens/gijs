(function (root, factory) {
  const gameLogic = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = gameLogic;
  } else {
    root.SkyHopGameLogic = gameLogic;
  }
})(globalThis, function () {
  "use strict";

  const jumpVelocity = 560;
  const gravity = 1450;
  const silverCoinNames = Object.freeze(["Fiene", "Gijs", "Eef"]);

  function createRunState() {
    return {
      plane: { x: 0, height: 0, velocity: 0 },
      obstacles: [],
      coins: [],
      state: "ready",
      score: 0,
      coinPoints: 0,
      elapsed: 0,
      spawnIn: 1.15,
      spawnCount: 0,
      coinSpawnIn: 1.5
    };
  }

  function startRun(run) {
    run.state = "playing";
    run.score = 0;
    run.coinPoints = 0;
    run.elapsed = 0;
    run.spawnIn = 1.05;
    run.spawnCount = 0;
    run.coinSpawnIn = 1.5;
    run.obstacles.length = 0;
    run.coins.length = 0;
    run.plane.height = 0;
    run.plane.velocity = 0;
  }

  function hop(plane) {
    plane.velocity = jumpVelocity;
  }

  function updatePlane(plane, delta, groundY) {
    plane.velocity -= gravity * delta;
    plane.height += plane.velocity * delta;
    const maxHeight = Math.max(0, groundY - 35 - 24);
    if (plane.height < 0) {
      plane.height = 0;
      plane.velocity = 0;
    } else if (plane.height > maxHeight) {
      plane.height = maxHeight;
      plane.velocity = Math.min(plane.velocity, 0);
    }
  }

  function coinValue(name) {
    if (name === "Willem") {
      return 5;
    }
    if (silverCoinNames.includes(name)) {
      return 1;
    }
    throw new RangeError(`Unknown coin name: ${name}`);
  }

  function collectCoin(run, coin) {
    run.coinPoints += coinValue(coin.name);
    return run.coinPoints;
  }

  function totalScore(run) {
    return run.score + run.coinPoints;
  }

  function rectanglesOverlap(first, second) {
    return first.right > second.left
      && first.left < second.right
      && first.bottom > second.top
      && first.top < second.bottom;
  }

  function hitObstacle(run, planeBounds, obstacleBounds) {
    if (run.state !== "playing" || !rectanglesOverlap(planeBounds, obstacleBounds)) {
      return false;
    }
    run.state = "over";
    return true;
  }

  function finishRun(run) {
    run.state = "over";
  }

  return {
    collectCoin,
    coinValue,
    createRunState,
    finishRun,
    hitObstacle,
    hop,
    rectanglesOverlap,
    silverCoinNames,
    startRun,
    totalScore,
    updatePlane
  };
});
