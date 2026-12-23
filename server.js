const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const os = require("os");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const HOST_PIN = process.env.HOST_PIN || (process.env.NODE_ENV === "production" ? "" : "2468");
if (process.env.NODE_ENV === "production" && (!HOST_PIN || HOST_PIN.length < 8)) {
  throw new Error("Set HOST_PIN to a private value of at least 8 characters in your hosting environment.");
}

app.use(express.static(path.join(__dirname, "public")));
app.get("/healthz", (_, res) => res.status(200).send("ok"));
app.get("/", (_, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

let state = {
  code: null, title: "Magick Entertainments Quiz Night", status: "lobby",
  round: 0, questionIndex: -1, question: null, revealed: false,
  timerEndsAt: null, seconds: 20, players: {}, questions: [], history: []
};

const publicState = () => ({
  code: state.code, title: state.title, status: state.status,
  round: state.round, questionIndex: state.questionIndex,
  question: state.question ? { ...state.question, correct: state.revealed ? state.question.correct : undefined } : null, revealed: state.revealed,
  timerEndsAt: state.timerEndsAt, seconds: state.seconds,
  players: Object.values(state.players).map(p => ({
    id: p.id, name: p.name, score: p.score, connected: p.connected
  })),
  history: state.history, questionCount: state.questions.length
});
function broadcast() { io.emit("state", publicState()); }
function makeCode() { return String(Math.floor(100000 + Math.random() * 900000)); }

io.on("connection", socket => {
  socket.emit("state", publicState());

  socket.on("host:login", pin => {
    if (String(pin) !== HOST_PIN) return socket.emit("host:login-result", {ok:false, message:"Incorrect host PIN"});
    socket.data.isHost = true;
    socket.emit("host:login-result", {ok:true});
    socket.emit("state", publicState());
  });

  socket.on("host:create", data => {
    if (!socket.data.isHost) return;
    state = {
      code: makeCode(), title: (data.title || "Magick Entertainments Quiz Night").slice(0,80),
      status:"lobby", round:0, questionIndex:-1, question:null, revealed:false,
      timerEndsAt:null, seconds:20, players:{}, questions:Array.isArray(data.questions) ? data.questions.slice(0,100) : [], history:[]
    };
    broadcast();
  });

  socket.on("player:join", data => {
    if (!state.code || String(data.code) !== state.code) return socket.emit("join:result", {ok:false, message:"That joining code isn't active."});
    const name = String(data.name || "").trim().slice(0,30);
    if (!name) return socket.emit("join:result", {ok:false, message:"Enter a player or team name."});
    const duplicate = Object.values(state.players).some(p => p.name.toLowerCase() === name.toLowerCase());
    if (duplicate) return socket.emit("join:result", {ok:false, message:"That name is already being used. Try another."});
    const player = {id:socket.id, name, score:0, connected:true, answer:null, submittedAt:null};
    state.players[socket.id] = player;
    socket.data.playerId = socket.id;
    socket.emit("join:result", {ok:true, name});
    broadcast();
  });

  socket.on("player:answer", answer => {
    const p = state.players[socket.data.playerId];
    if (!p || state.status !== "question" || state.revealed || p.answer !== null) return;
    if (state.timerEndsAt && Date.now() > state.timerEndsAt) return;
    p.answer = String(answer).slice(0,300);
    p.submittedAt = Date.now();
    socket.emit("answer:received");
    broadcast();
  });

  socket.on("host:start", () => {
    if (!socket.data.isHost || !state.questions.length) return;
    state.status = "playing"; state.round = 1; state.questionIndex = -1;
    nextQuestion(); broadcast();
  });
  socket.on("host:next", () => { if (socket.data.isHost) { nextQuestion(); broadcast(); }});
  socket.on("host:reveal", () => {
    if (!socket.data.isHost || state.status !== "question") return;
    state.revealed = true; state.status = "revealed"; state.timerEndsAt = null;
    const q = state.question;
    if (q && q.type === "multiple") {
      Object.values(state.players).forEach(p => {
        if (p.answer !== null && p.answer === q.correct) p.score += Number(q.points || 1);
      });
    }
    state.history.push({question:q?.text || "", answer:q?.correct || "", players:Object.values(state.players).map(p=>({name:p.name, answer:p.answer, score:p.score}))});
    broadcast();
  });
  socket.on("host:timer", seconds => {
    if (!socket.data.isHost || state.status !== "question") return;
    const n = Math.max(5, Math.min(180, Number(seconds) || 20));
    state.seconds = n; state.timerEndsAt = Date.now() + n*1000; broadcast();
  });
  socket.on("host:pause", () => {
    if (!socket.data.isHost) return;
    state.status = state.status === "paused" ? (state.revealed ? "revealed" : "question") : "paused";
    broadcast();
  });
  socket.on("host:score", data => {
    if (!socket.data.isHost) return;
    const p = state.players[data.id];
    if (p) { p.score = Math.max(0, p.score + Math.max(-100, Math.min(100, Number(data.delta)||0))); broadcast(); }
  });
  socket.on("host:remove", id => {
    if (!socket.data.isHost) return;
    delete state.players[id]; broadcast();
  });
  socket.on("host:end", () => {
    if (!socket.data.isHost) return;
    state.status = "finished"; state.timerEndsAt = null; broadcast();
  });
  socket.on("disconnect", () => {
    const p = state.players[socket.data.playerId];
    if (p) { p.connected = false; broadcast(); }
  });
});

function nextQuestion() {
  state.questionIndex++;
  if (state.questionIndex >= state.questions.length) {
    state.status = "finished"; state.question = null; state.timerEndsAt = null; return;
  }
  state.question = state.questions[state.questionIndex];
  state.status = "question"; state.revealed = false;
  state.timerEndsAt = null;
  Object.values(state.players).forEach(p => { p.answer = null; p.submittedAt = null; });
}
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const item of (list || []))
    if (item.family === "IPv4" && !item.internal) out.push(item.address);
  return out;
}
server.listen(PORT, "0.0.0.0", () => {
  console.log(`\nMAGICK ENTERTAINMENTS QUIZ APP`);
  console.log(`This computer: http://localhost:${PORT}`);
  lanAddresses().forEach(ip => console.log(`Wi-Fi devices: http://${ip}:${PORT}`));
  if (process.env.NODE_ENV !== "production") console.log(`Development host PIN: ${HOST_PIN} (change this before public use)\n`);
});
