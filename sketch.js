
let width = 400;
let height = 400;
let button1, button2;
const MENU = 0;
const SONGLIST = 1;
const GAME = 2;
const RANDOM = 3;
const END = 4;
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
let songs = [
  {
    name: "Flower Dance",
    folder: "Songs/flowerdance"
  },
  {
    name: "Interstellar Travel",
    folder: "Songs/interstellartravel"
  }
];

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
  createCanvas(width, height);
  button1 = createButton('song list');
  button1.position(0, 100);
  button1.style("font-size", "28px");
  button1.style("font-family", "Dancing Script");
  button1.style("color", "rgb(255,255,255)");
  button1.style("background-color", "rgb(151,130,244)");
  button1.style("border-color", "rgb(43,53,186)");
  button1.style("border-width", "3px");
  button1.mousePressed(() => {
    state = SONGLIST;
  });

  button2 = createButton('back to menu');
  button2.position(250, 100);
  button2.style("font-size", "28px");
  button2.style("font-family", "Dancing Script");
  button2.style("background-color", "rgb(0, 255, 234)");
  button2.style("border-color", "rgb(255, 255, 255)");
  button2.style("border-width", "3px");
  button2.style("border-radius", "10px");
  button2.mousePressed(() => {
    state = MENU;
  });

  for (let i = 0; i < songs.length; i++) {
    let b = createButton(songs[i].name);
    b.position(50, 150 + i * 50);
    b.style("font-size", "20px");
    b.mousePressed(() => {
      currentSongIndex = i;
      loadCurrentSong(() => {
        state = GAME;
        userStartAudio();
        song.play();
      });
    });

  songButtons.push(b);  // store globally
  }
}

function draw() {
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
  }
}

function drawMenu(){
  background(0);
  textAlign(CENTER);
  textSize(30);
  fill(255);
  text("Menu", width / 2, 50);

  button1.show();
  button2.hide();
  songButtons.forEach(b => b.hide());
}

function drawSonglist() {
  background(0);
  textAlign(CENTER);
  textSize(30);
  fill(255);
  text("Song list", width / 2, 50);

  button1.hide(); // back to menu button
  button2.show();
  songButtons.forEach(b => b.show());
}

function drawGame() {
  background(0);

  if (!beatmap) {
    textAlign(CENTER);
    fill(255);
    text("Loading beatmap...", width / 2, height / 2);
    return;
  }

  button1.hide();
  button2.hide();
  songButtons.forEach(b => b.hide());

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
        flashColour: null,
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
    fill(255, 105, 180); // pink
  } else {
    fill(255, 0, 0); // normal red
  }
  rect(0, height - 50, width, laneWidth/4);

  rectMode(CENTER);

  // --- Draw notes ---
  for (let i = activeNotes.length - 1; i >= 0; i--) {
    let note = activeNotes[i];
    let timeUntilHit = note.targetTime - currentTime;
    let y = height - 50 - (timeUntilHit * noteSpeed);
    let x = note.lane * laneWidth + laneWidth / 2;

    // SHORT NOTE MISS
    if (!note.isLong && !note.hit && currentTime - note.targetTime > badWindow) {
      hitLog.push({
        text: "MISS!",
        time: currentTime,
        colour: [255,0,0]
      });
      combo = 0;
      activeNotes.splice(i,1);
      continue;
    }

    // COLOR
    if (note.flashColour) {
      fill(note.flashColour);
    } else {
      fill(255);
    }

    // LONG NOTES
    if (note.isLong) {
      let endY = height - 50 - ((note.endTime - currentTime) * noteSpeed);
      let topY = y;

      // While holding
      if (note.holding) {
        let laneKey = Object.keys(keyToLane).find(k => keyToLane[k] === note.lane);
        if (keysHeld[laneKey]) {
          fill(note.flashColour || [0,255,255]);
        } else {
          fill(255); // released early
        }
      } else {
        fill(255);
      }

      rect(x, (topY + endY)/2, laneWidth*0.8, abs(endY - topY));

      // Handle release/end
      let laneKey = Object.keys(keyToLane).find(k => keyToLane[k] === note.lane);

      if (note.holding) {
        if (!keysHeld[laneKey] && currentTime < note.endTime) {
          hitLog.push({text:"MISS!", time:currentTime, colour:[255,0,0]});
          combo = 0;
          activeNotes.splice(i,1);
          continue;
        }

        if (currentTime >= note.endTime) {
          hitLog.push({text:"PERFECT", time:currentTime, colour:[0,255,255]});
          activeNotes.splice(i,1);
          continue;
        }
      }

    } 
    // SHORT NOTES
    else {
      rect(x, y, laneWidth*0.8, laneWidth/4);
    }

    // REMOVE after flash
    if (note.flashColour && currentTime - note.flashStart > flashDuration) {
      note.flashColour = null;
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
        fill(entry.colour[0], entry.colour[1], entry.colour[2]);
      } else {
        fill(255);
      }
      text(entry.text, width - 10, logY);
      logY += 25;
    } else {
      hitLog.splice(i,1);
    }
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
  }
  else if (type === "GOOD") {
    baseScore = 100;
    combo++;
  }
  else if (type === "BAD") {
    baseScore = 50;
    combo = 0;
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

  activeNotes.splice(noteIndex,1);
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
        note.holding = true;
        note.hit = true;
        note.flashColour = [0,255,255];
        note.flashStart = currentTime;
        hitLog.push({text:"HOLD", time:currentTime, colour:[0,255,255]});
        hitSomething = true;
        break;
      }
      else if (diff < goodWindow) {
        note.holding = true;
        note.hit = true;
        note.flashColour = [0,255,0];
        note.flashStart = currentTime;
        hitLog.push({text:"HOLD", time:currentTime, colour:[0,255,0]});
        hitSomething = true;
        break;
      }
      else if (diff < badWindow) {
        note.holding = true;
        note.hit = true;
        note.flashColour = [255,255,0];
        note.flashStart = currentTime;
        hitLog.push({text:"HOLD", time:currentTime, colour:[255,255,0]});
        hitSomething = true;
        break;
      }
      continue;
    }

    // SHORT NOTES
    if (!note.hit) {
      if (diff < perfectWindow) {
        registerHit("PERFECT", [0,255,255], currentTime, i);
        hitSomething = true;
        break;
      }
      else if (diff < goodWindow) {
        registerHit("GOOD", [0,255,0], currentTime, i);
        hitSomething = true;
        break;
      }
      else if (diff < badWindow) {
        registerHit("BAD", [255,255,0], currentTime, i);
        hitSomething = true;
        break;
      }
    }
  }

  // Pressed a key with no note
  if (!hitSomething) {
    hitLog.push({text:"MISS!", time:currentTime, colour:[255,0,0]});
    combo = 0;
  }
}

function keyReleased() {
  keysHeld[key.toLowerCase()] = false;
}