const socket = io();
let currentState = null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function setState(s){ currentState=s; document.dispatchEvent(new CustomEvent("quizstate",{detail:s})); }
socket.on("state",setState);
