
let width = 400;
let height = 400;
let button1, button2;
const MENU = 0;
const SONGLIST = 1;
const GAME = 2;
const RANDOM = 3;
const END = 4;
let visLayer;
let state = MENU;
let lanes = 4;
let activeNotes = [];
let noteSpeed = 150;        // slower, pixels per second
let travelTime = height / noteSpeed; // longer travel time
let songButtons = [];
let hitLog = []; // stores {text, time} objects
let logDuration = 2; // seconds each message stays on screen
let flashDuration = 0.3; // seconds each message stays coloured
let perfectWindow = 0.05;
let goodWindow = 0.10;
let badWindow = 0.15;
let keysHeld = {};
let score = 0;
let combo = 0;
let maxCombo = 0;
let perfectCount = 0;
let goodCount = 0;
let badCount = 0;
let missCount = 0;
let hitLineY = height - 50;
let hitBarHeight = 15; // or laneWidth/4 if you prefer
let noteHeight;
let songListDiv;
let fft;
let size = 15;
let num = 10;
let grid = [];
let distFromCenter = [];
let min = 20;
let songs = [
  {
    name: "Flower Dance",
    folder: "Songs/flowerdance",
    cover: "Songs/flowerdance/cover.jpg",
    highScore: 0
  },
  {
    name: "Interstellar Travel",
    folder: "Songs/interstellartravel",
    cover: "Songs/interstellartravel/cover.jpg",
    highScore: 0
  }
];
let visualizers = [
  {
    name: "Cube Wave",
    price: 0,
    owned: true,
    draw: cubeVisualizer
  }
];
let currentVisualizer = 0;
let currentSongIndex = 0;
let song;
let beatmap;

let keyToLane = {
  'd': 0,
  'f': 1,
  'j': 2,
  'k': 3
};
let bpm = 125;
let beatLength = 60 / bpm;
let COL_PERFECT = [180, 100, 100]; // cyan
let COL_GOOD    = [120, 100, 100]; // green
let COL_BAD     = [60, 100, 100];  // yellow
let COL_MISS    = [0, 100, 100];   // red
let COL_HOLD    = [300, 80, 100];  // pink-ish

function loadCurrentSong(onLoaded) {
  let selected = songs[currentSongIndex];

  loadSound(selected.folder + "/audio.mp3", (s) => {
    song = s;
    loadJSON(selected.folder + "/beatmap.json", (b) => {
      beatmap = b;
      activeNotes = [];
      if (onLoaded) onLoaded(); // only play after everything loaded
    });
  });
}

function setup() {
  colorMode(HSB, 360, 100, 100);
  for (let s of songs) {
    let saved = localStorage.getItem("highscore_" + s.name);
    if (saved !== null) {
      s.highScore = Number(saved);
    }
  }
  songListDiv = createDiv();
  songListDiv.position(40, 100);
  songListDiv.size(320, 260);
  songListDiv.style("overflow-y", "scroll");
  songListDiv.style("background", "rgba(0,0,0,0.4)");
  songListDiv.style("padding", "10px");
  songListDiv.style("border-radius", "10px");
  songListDiv.hide();
  visLayer = createGraphics(width, height, WEBGL);
  noteHeight = (width / lanes) / 4;
  cnv = createCanvas(width, height);
  fft = new p5.FFT();
  setupCubeVisualizer();
  cnv.style('z-index', '-1');
  button1 = createButton('song list');
  button1.position(0, 100);
  button1.style("font-size", "28px");
  button1.style("font-family", 'GlitechRegular-0vqPR');
  button1.style("color", "rgb(255,255,255)");
  button1.style("background-color", "rgb(151,130,244)");
  button1.style("border-color", "rgb(43,53,186)");
  button1.style("border-width", "3px");
  button1.mousePressed(() => {
    state = SONGLIST;
  });

  button2 = createButton('back to menu');
  button2.position(300, 25);
  button2.style("font-size", "14px");
  button2.style("font-family", 'GlitechRegular-0vqPR');
  button2.style("background-color", "rgb(0, 255, 234)");
  button2.style("border-color", "rgb(255, 255, 255)");
  button2.style("border-width", "3px");
  button2.style("border-radius", "10px");
  button2.mousePressed(() => {
    console.log("button2 clicked");

    if (song) {
      song.stop();
    }

    activeNotes = [];

  // reset beatmap notes
    if (beatmap) {
      for (let note of beatmap) {
        note.spawned = false;
      }
    }

    state = MENU;
  });

  for (let i = 0; i < songs.length; i++) {

    let row = createDiv();
    row.parent(songListDiv);

    row.style("display", "flex");
    row.style("align-items", "center");
    row.style("margin-bottom", "10px");
    row.style("background", "rgba(255,255,255,0.1)");
    row.style("padding", "8px");
    row.style("border-radius", "8px");
    row.style("cursor", "pointer");

    // Cover image
    let cover = createImg(songs[i].cover, "cover");
    cover.parent(row);
    cover.size(50, 50);
    cover.style("margin-right", "10px");

    // Song title
    let title = createDiv(songs[i].name);
    title.parent(row);
    title.style("flex-grow", "1");
    title.style("color", "white");
    title.style("font-size", "18px");

    // High score
    let scoreText = createDiv("HS: " + songs[i].highScore);
    songs[i].scoreElement = scoreText;
    scoreText.parent(row);
    scoreText.style("color", "cyan");

    songs[i].scoreElement = scoreText;

    row.mouseOver(() => {
      row.style("background", "rgba(255,255,255,0.25)");
    });

    row.mouseOut(() => {
      row.style("background", "rgba(255,255,255,0.1)");
    });

    row.mousePressed(() => {
      score = 0;
      combo = 0;
      maxCombo = 0;
      perfectCount = 0;
      goodCount = 0;
      badCount = 0;
      missCount = 0;
      hitLog = [];
      currentSongIndex = i;
      loadCurrentSong(() => {
        state = GAME;
        userStartAudio();
        song.play();
      });
    });
  }
}

function setupCubeVisualizer() {
  grid = [];
  distFromCenter = [];

  for (let i=0; i<num; i++) {
    grid[i] = [];
    for (let j=0; j<num; j++) {
      grid[i][j] = [];
      for (let k=0; k<num; k++) {

        grid[i][j][k] = floor(random(2));

        let offset = size/2 - num/2*size;
        let x = i*size + offset;
        let y = j*size + offset;
        let z = k*size + offset;

        let distance = dist(x,y,z,0,0,0);

        distFromCenter.push({i,j,k,distance});
      }
    }
  }

  distFromCenter.sort(compareDistances);
}
function compareDistances(a, b) {
  return a.distance - b.distance;
}
function cubeVisualizer(g, fft) {
  g.clear();

  let spectrum = fft.analyze();

  g.push();

  g.rotateY(frameCount * 0.01);
  g.rotateX(frameCount * 0.005);

  g.translate(0, 0, -150);

  for (let i = 0; i < num; i++) {
    for (let j = 0; j < num; j++) {
      for (let k = 0; k < num; k++) {

        let index = i * num * num + j * num + k;
        let spec = spectrum[index % spectrum.length];

        let hueVal = (map(index, 0, num*num*num, 0, 360) + frameCount) % 360;
        let brightness = map(spec, 0, 255, 40, 100);

        g.colorMode(HSB, 360, 100, 100);
        g.emissiveMaterial(hueVal, 80, brightness);

        g.push();
        g.translate(
          (i - num/2) * size,
          (j - num/2) * size,
          (k - num/2) * size
        );
        g.box(size * 0.7);
        g.pop();
      }
    }
  }

  g.pop();
}

function draw() {
  console.log("STATE:", state);
  switch (state) {
    case MENU:
      drawMenu();
      break;

    case SONGLIST:
      drawSonglist();
      break;
    
    case GAME:
      drawGame();
      break;

    case END:
      drawResults();
      break;
  }
}

function drawMenu(){
  songListDiv.hide();
  background(0);

  if (song && song.isPlaying()) {
    song.stop();
  }

  textAlign(CENTER);
  textSize(30);
  fill(255);
  text("Menu", width / 2, 50);

  button1.show();
  button2.hide();
}

function drawSonglist() {
  songListDiv.show();
  button2.show();
  background(0);
  textAlign(CENTER);
  textSize(30);
  fill(255);
  text("Song list", width / 2, 50);

  button1.hide(); // back to menu button
}

function drawGame() {
  background(0);

// draw visualiser to buffer
  cubeVisualizer(visLayer, fft);

// draw buffer onto screen
  image(visLayer, 0, 0);
  songListDiv.hide();

  if (!beatmap) {
    textAlign(CENTER);
    fill(255);
    text("Loading beatmap...", width / 2, height / 2);
    return;
  }

  button1.hide();
  button2.hide();

  let currentTime = song ? song.currentTime() : 0;

  // --- Spawn notes ---
  for (let note of beatmap) {
    if (!note.spawned && currentTime >= note.time - travelTime) {
      note.spawned = true;
      activeNotes.push({
        lane: note.lane,
        targetTime: note.time,
        endTime: note.endTime ?? null,
        isLong: note.endTime != null,

        holding: false,
        hit: false,

        startColour: null,
        holdColour: [300, 80, 100], // pink
        releaseColour: null,

        flashStart: 0
      });
    }
  }

  // --- Draw lanes ---
  let laneWidth = width / lanes;
  stroke(255);
  for (let i = 0; i < lanes; i++) {
    line(i * laneWidth, 0, i * laneWidth, height);
  }

  let holdingLongNote = false;

  for (let note of activeNotes) {
    if (note.isLong && note.holding) {
      let laneKey = Object.keys(keyToLane).find(k => keyToLane[k] === note.lane);
      if (keysHeld[laneKey]) {
        holdingLongNote = true;
        break;
      }
    }
  }

  // --- Draw hit line ---
  rectMode(CORNER);
  noStroke();
  if (holdingLongNote) {
    fill(COL_HOLD[0], COL_HOLD[1], COL_HOLD[2]); // pink in HSB
  } else {
    fill(COL_MISS[0], COL_MISS[1], COL_MISS[2]); // red in HSB
  }
  rect(0, hitLineY, width, noteHeight);

  rectMode(CENTER);

  // --- Draw notes ---
  for (let i = activeNotes.length - 1; i >= 0; i--) {
    let note = activeNotes[i];
    let timeUntilHit = note.targetTime - currentTime;
    let y = hitLineY + hitBarHeight/2 - (timeUntilHit * noteSpeed);
    let x = note.lane * laneWidth + laneWidth / 2;

    // SHORT NOTE MISS
    if (!note.isLong && !note.hit && currentTime - note.targetTime > badWindow) {
      hitLog.push({
        text: "MISS!",
        time: currentTime,
        colour: COL_MISS
      });
      combo = 0;
      missCount++;
      activeNotes.splice(i,1);
      continue;
    }

    // COLOR
    if (note.flashColour) {
      fill(note.flashColour[0], note.flashColour[1], note.flashColour[2]);
    } else {
      fill(255);
    }

    // LONG NOTES
    if (note.isLong) {
      let endY = height - 50 - ((note.endTime - currentTime) * noteSpeed);
      let topY = y;

      // While holding
      let col = [0, 0, 100]; // default white (HSB)

      // if note has been hit
      if (note.hit) {
        let laneKey = Object.keys(keyToLane).find(k => keyToLane[k] === note.lane);

        if (note.holding && keysHeld[laneKey]) {
          // actively holding
          col = note.holdColour || [300, 80, 100]; // pink
        } else if (!keysHeld[laneKey] && currentTime < note.endTime) {
          // released early
          col = [0, 100, 100]; // red
        } else {
          // just show start colour
          col = note.startColour || [180, 100, 100];
        }
      }

      // apply colour
      fill(col[0], col[1], col[2]);

      rect(x, (topY + endY)/2, laneWidth*0.8, abs(endY - topY));

      if (note.holding) {
        let laneKey = Object.keys(keyToLane).find(k => keyToLane[k] === note.lane);

        // released early
        if (!keysHeld[laneKey] && currentTime < note.endTime) {
          note.releaseColour = COL_MISS;

          hitLog.push({text:"MISS!", time:currentTime, colour:COL_MISS});
          combo = 0;
          missCount++;

          activeNotes.splice(i,1);
          continue;
        }

        // released at correct time
        if (!keysHeld[laneKey] && currentTime >= note.endTime) {
          let diffEnd = abs(currentTime - note.endTime);

          if (diffEnd < perfectWindow) {
            note.releaseColour = COL_PERFECT;
            perfectCount++;
          }
          else if (diffEnd < goodWindow) {
            note.releaseColour = COL_GOOD;
            goodCount++;
          }
          else {
            note.releaseColour = COL_BAD;
            badCount++;
          }

          hitLog.push({text:"RELEASE", time:currentTime, colour:note.releaseColour});
          activeNotes.splice(i,1);
          continue;
        }
      }
    } 
    // SHORT NOTES
    else {
      rect(x, y, laneWidth*0.8, noteHeight);
    }

    // REMOVE after flash
    if (!note.isLong && note.hit && currentTime - note.flashStart > flashDuration) {
      activeNotes.splice(i,1);
      continue;
    }
  }

  // --- Draw song title ---
  fill(255);
  textAlign(LEFT, TOP);
  textSize(20);
  text(songs[currentSongIndex].name, 10, 10);

  // --- Draw score ---
  textAlign(CENTER, TOP);
  textSize(24);
  fill(255);
  text("Score: " + score, width/2, 10);

// --- Draw combo ---
  textSize(20);
  text("Combo: " + combo, width/2, 40);

  let multiplier = 1 + combo * 0.05;

  textSize(16);
  text("x" + multiplier.toFixed(2), width/2, 65);

  // --- Draw hit log ---
  textAlign(RIGHT, TOP);
  textSize(20);
  let logY = 10;
  for (let i = hitLog.length - 1; i >= 0; i--) {
    let entry = hitLog[i];
    let age = currentTime - entry.time;

    if (age < logDuration) {
      if (age < flashDuration) {
        if (!entry.colour) {
            console.warn("NULL COLOUR DETECTED", entry);
          }
        if (entry.colour) {
            fill(entry.colour[0], entry.colour[1], entry.colour[2]);
          } else {
            fill(255);
          }
      } else {
        fill(255);
      }
      text(entry.text, width - 10, logY);
      logY += 25;
    } else {
      hitLog.splice(i,1);
    }
  }
  if (state === GAME && song && !song.isPlaying() && activeNotes.length === 0) {
    state = END;
  }
}

function registerHit(type, colour, currentTime, noteIndex){

  let note = activeNotes[noteIndex];

  if (note) {
    note.flashColour = colour;
    note.flashStart = currentTime;
  }

  // --- scoring ---
  let baseScore = 0;

  if (type === "PERFECT") {
    baseScore = 300;
    combo++;
    perfectCount++;
  }
  else if (type === "GOOD") {
    baseScore = 100;
    combo++;
    goodCount++;
  }
  else if (type === "BAD") {
    baseScore = 50;
    combo = 0;
    badCount++;
  }

  let multiplier = 1 + combo * 0.05;
  score += Math.floor(baseScore * multiplier);

  if (combo > maxCombo) {
    maxCombo = combo;
  }

  hitLog.push({
    text: type,
    time: currentTime,
    colour: colour
  });

  note.hit = true;
}

function keyPressed() {
  keysHeld[key.toLowerCase()] = true;

  let lane = keyToLane[key.toLowerCase()];
  if (lane === undefined) return;

  let currentTime = song.currentTime();
  let hitSomething = false;

  for (let i = activeNotes.length - 1; i >= 0; i--) {
    let note = activeNotes[i];
    let diff = abs(currentTime - note.targetTime);

    if (note.lane !== lane) continue;

    // LONG NOTES
    if (note.isLong && !note.hit) {
      if (diff < perfectWindow) {
        note.startColour = COL_PERFECT;
      }
      else if (diff < goodWindow) {
        note.startColour = COL_GOOD;
      }
      else if (diff < badWindow) {
        note.startColour = COL_BAD;
      } else {
        note.startColour = COL_MISS; // 🔥 fallback
      }

      note.holdColour = COL_HOLD;
      note.flashStart = currentTime;

      hitLog.push({text:"HOLD", time:currentTime, colour:note.startColour});
      break;
    }

    // SHORT NOTES
    if (!note.hit) {
      if (diff < perfectWindow) {
        registerHit("PERFECT", COL_PERFECT, currentTime, i);
        hitSomething = true;
        break;
      }
      else if (diff < goodWindow) {
        registerHit("GOOD", COL_GOOD, currentTime, i);
        hitSomething = true;
        break;
      }
      else if (diff < badWindow) {
        registerHit("BAD", COL_BAD, currentTime, i);
        hitSomething = true;
        break;
      }
    }
  }

  // Pressed a key with no note
  if (!hitSomething) {
    hitLog.push({text:"MISS!", time:currentTime, colour:COL_MISS});
    combo = 0;
    missCount++;
  }
}

function keyReleased() {
  keysHeld[key.toLowerCase()] = false;
}

function drawResults() {
  let songData = songs[currentSongIndex];

  if (score > songData.highScore) {
    songData.highScore = score;

    localStorage.setItem(
      "highscore_" + songData.name,
      score
    );
    songData.scoreElement.html("HS: " + songData.highScore);
  }
  songListDiv.hide();
  background(10, 15, 35);
  button1.hide();
  button2.show();
  button2.position(250, 40);   // reset position just in case
  button2.style("z-index", "100"); // bring above canvas

  textAlign(CENTER);
  fill(255);

  textSize(40);
  text("RESULTS", width/2, 60);

  textSize(22);
  text("Song: " + songs[currentSongIndex].name, width/2, 110);

  textSize(26);
  text("Score: " + score, width/2, 160);
  text("Max Combo: " + maxCombo, width/2, 195);

  let totalHits = perfectCount + goodCount + badCount + missCount;
  let accuracy = 0;
  if (totalHits > 0) {
    accuracy = (
      perfectCount * 300 +
      goodCount * 100 +
      badCount * 50
    ) / (totalHits * 300);
  }

  text("Accuracy: " + (accuracy * 100).toFixed(2) + "%", width/2, 230);

  textSize(20);
  fill(COL_PERFECT[0], COL_PERFECT[1], COL_PERFECT[2]); text("Perfect: " + perfectCount, width/2, 270);
  fill(COL_GOOD[0], COL_GOOD[1], COL_GOOD[2]);   text("Good: " + goodCount, width/2, 300);
  fill(COL_BAD[0], COL_BAD[1], COL_BAD[2]); text("Bad: " + badCount, width/2, 330);
  fill(COL_MISS[0], COL_MISS[1], COL_MISS[2]);   text("Miss: " + missCount, width/2, 360);

  drawRank(accuracy);
}

function drawRank(accuracy) {
  let rank;

  if (accuracy >= 0.95) rank = "S";
  else if (accuracy >= 0.90) rank = "A";
  else if (accuracy >= 0.80) rank = "B";
  else if (accuracy >= 0.70) rank = "C";
  else rank = "D";

  textSize(40);
  fill(255);
  text("Rank: " + rank, width/2, 390);
}