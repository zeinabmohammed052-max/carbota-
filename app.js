let hardwareOnline = false,
    roverBaseUrl = "http://192.168.4.1",
    currentMode = "manual",
    currentLang = "en",
    burstsLeft = 160,
    tankLeft = 300,
    simAnimId = null,
    voiceModeActive = false,
    nightVisionOn = false;

window.addEventListener("DOMContentLoaded", () => {
  writeLog("Carbota Smart Hub Ready.");
  setupHoldControls();
  setupKeyboardControls();
  setupVoiceReader();
  runDataSim();
  calcROI();
  calcPHI();
  startGyroTelemetry();
});

function openTab(tabId, btnEl) {
  document.querySelectorAll(".tab-view").forEach(s => s.classList.remove("active-view"));
  const t = document.getElementById(tabId);
  if (t) t.classList.add("active-view");
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active-box"));
  if (btnEl) {
    if (btnEl.length) btnEl.forEach(b => { if (b.getAttribute("onclick").includes(tabId)) b.classList.add("active-box"); });
    else btnEl.classList.add("active-box");
  }
}

function flashActiveBox(el) {
  if (!el) return;
  el.classList.add("active-box");
  setTimeout(() => el.classList.remove("active-box"), 300);
}

function runDataSim() {
  const aEl = document.getElementById("simArea");
  if (!aEl) return;
  const area = Math.max(1, parseFloat(aEl.value) || 4200),
        scale = document.getElementById("simScale").value,
        mode = document.getElementById("simSprayMode").value;
  const litres = area * 0.045 * (mode === "targeted" ? 0.45 : 1),
        co2 = litres * 5.56;
  const cost = Math.round((litres * 2.25) + (scale === "large" ? (co2 / 1350) * 80 : (co2 / 16) * 40) + 2),
        rival = Math.round(area * 0.43);
  document.getElementById("resLitres").textContent = litres.toFixed(1) + " L";
  document.getElementById("resCo2").textContent = co2 >= 1000 ? (co2 / 1000).toFixed(2) + " kg" : Math.round(co2) + " g";
  document.getElementById("resCost").textContent = cost + " EGP";
  document.getElementById("resTime").textContent = (area / (scale === "large" ? 750 : 280)).toFixed(1) + " Hrs";
  document.getElementById("lblRivalCost").textContent = rival.toLocaleString() + " EGP";
  document.getElementById("lblCarbotaCost").textContent = cost.toLocaleString() + " EGP";
  const pct = Math.min(100, Math.max(8, Math.round((cost / Math.max(1, rival)) * 100)));
  document.getElementById("barCarbotaCost").style.width = pct + "%";
}

function calcROI() {
  const fEl = document.getElementById("roiFeddans");
  if (!fEl) return;
  const f = Math.max(1, parseFloat(fEl.value) || 2),
        s = Math.max(1, parseFloat(document.getElementById("roiSprays").value) || 2);
  const mSave = f * s * 1565,
        months = (13000 / Math.max(1, mSave)).toFixed(1),
        yNet = (mSave * 12) - 13000;
  document.getElementById("roiMonthly").textContent = mSave.toLocaleString() + " EGP";
  document.getElementById("roiMonths").textContent = months + " Months";
  document.getElementById("roiYearly").textContent = (yNet >= 0 ? "+" : "") + yNet.toLocaleString() + " EGP";
}

function diagnosePest(type, btnEl) {
  document.querySelectorAll(".sym-btn").forEach(b => b.classList.remove("active-box"));
  if (btnEl) btnEl.classList.add("active-box");
  const data = {
    aphids: "<strong>Diagnosis: Aphids (حشرة المنّ)</strong><br>• <strong>Recipe:</strong> 0.5% Neem Oil + 1.0% Potassium Soap.<br>• <strong>Carbota Setting:</strong> Servo Boom 20°–65° to coat undersides of young shoots.",
    whitefly: "<strong>Diagnosis: Whitefly (الذبابة البيضاء)</strong><br>• <strong>Recipe:</strong> 0.7% Neem Oil + 1.0% Potassium Soap (Dawn Patrol).<br>• <strong>Carbota Setting:</strong> Full sweep 10°–85° with 2.5s CO2 mist bursts.",
    mites: "<strong>Diagnosis: Spider Mites (العنكبوت الأحمر)</strong><br>• <strong>Recipe:</strong> 1.0% Potassium Soap + 0.5% Neem Oil.<br>• <strong>Carbota Setting:</strong> High-density 2.0 Bar misting targeting lower canopies."
  };
  document.getElementById("rxOutput").innerHTML = data[type] || data.aphids;
}

function toggleRoverSim(show) {
  const canvas = document.getElementById("roverSimCanvas"),
        exitBtn = document.getElementById("simExitBtn");
  if (!canvas) return;
  if (!show) {
    canvas.style.display = "none";
    exitBtn.style.display = "none";
    if (simAnimId) cancelAnimationFrame(simAnimId);
    return;
  }
  canvas.style.display = "block";
  exitBtn.style.display = "block";
  const ctx = canvas.getContext("2d");
  canvas.width = 520;
  canvas.height = 260;
  let rx = 30,
      state = "MOVING",
      timer = 0,
      plants = [{ x: 160, inf: true }, { x: 310, inf: true }, { x: 450, inf: true }];
  function loop() {
    ctx.clearRect(0, 0, 520, 260);
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(0, 225, 520, 35);
    plants.forEach(p => {
      ctx.strokeStyle = "#15803d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x, 225);
      ctx.lineTo(p.x, 125);
      ctx.stroke();
      ctx.fillStyle = p.inf ? "#eab308" : "#22c55e";
      ctx.beginPath();
      ctx.arc(p.x - 14, 165, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x + 14, 145, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "11px sans-serif";
      ctx.fillText(p.inf ? "⚠️ Pest" : "✅ Clean", p.x - 22, 112);
    });
    const hit = plants.find(p => p.inf && Math.abs(rx + 45 - p.x) < 10);
    if (hit && state === "MOVING") {
      state = "SPRAYING CO2";
      timer = 55;
    }
    if (state === "MOVING") {
      rx += 1.8;
      if (rx > 530) {
        rx = -60;
        plants.forEach(p => p.inf = true);
      }
    } else {
      timer--;
      ctx.fillStyle = "rgba(52,211,153,0.4)";
      ctx.beginPath();
      ctx.moveTo(rx + 45, 175);
      ctx.lineTo(rx + 95, 125);
      ctx.lineTo(rx + 95, 205);
      ctx.closePath();
      ctx.fill();
      if (timer <= 0) {
        hit.inf = false;
        state = "MOVING";
      }
    }
    ctx.fillStyle = "#059669";
    ctx.fillRect(rx, 198, 65, 20);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(rx + 8, 186, 24, 10);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx + 42, 198);
    ctx.lineTo(rx + 48, 172);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(rx + 14, 222, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx + 52, 222, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecfdf5";
    ctx.font = "bold 12px monospace";
    ctx.fillText("CARBOTA LIVE SIM | " + state + " | 2.0 BAR", 12, 22);
    simAnimId = requestAnimationFrame(loop);
  }
  loop();
}

function writeLog(t) {
  const c = document.getElementById("consoleLog");
  if (!c) return;
  const d = document.createElement("div");
  d.className = "log-line";
  d.textContent = `[${new Date().toLocaleTimeString()}] ${t}`;
  c.prepend(d);
}
function connectRover(b) {
  flashActiveBox(b);
  const ip = document.getElementById("roverIp").value.trim();
  if (!ip) return;
  roverBaseUrl = "http://" + ip;
  const v = document.getElementById("liveVideo");
  const streamUrl = "http://" + ip + ":81/stream";
  v.src = streamUrl;
  hardwareOnline = true;
  document.getElementById("standbyOverlay").style.display = "none";
  v.style.display = "block";
  document.getElementById("statusBadge").className = "badge online";
  document.getElementById("statusText").textContent = "Connected (Live)";
  writeLog("Camera Stream Bound -> " + streamUrl);
  v.onerror = () => {
    writeLog("⚠️ Camera Stream Error! Check Wi-Fi: Carbota_Rover");
  };
}

function dispatchCommand(p, b) {
  if (b) flashActiveBox(b);
  writeLog("TX -> /" + p);
  if (hardwareOnline) {
    fetch(roverBaseUrl + "/" + p, { mode: "no-cors" }).catch(() => {});
  }
}

function setupHoldControls() {
  document.querySelectorAll(".dir-btn").forEach(b => {
    const d = b.dataset.dir;
    const s = e => {
      e.preventDefault();
      b.classList.add("active-box");
      dispatchCommand("move?dir=" + d);
    };
    const e = ev => {
      ev.preventDefault();
      if (b.classList.contains("active-box")) {
        b.classList.remove("active-box");
        dispatchCommand("move?dir=stop");
      }
    };
    b.addEventListener("mousedown", s);
    b.addEventListener("mouseup", e);
    b.addEventListener("mouseleave", e);
    b.addEventListener("touchstart", s);
    b.addEventListener("touchend", e);
  });
}

function setupKeyboardControls() {
  const m = { ArrowUp: "forward", w: "forward", ArrowDown: "backward", s: "backward", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };
  let a = null;
  window.addEventListener("keydown", e => {
    if (m[e.key] && a !== e.key) { a = e.key; dispatchCommand("move?dir=" + m[e.key]); }
  });
  window.addEventListener("keyup", e => {
    if (m[e.key]) { a = null; dispatchCommand("move?dir=stop"); }
  });
}

function switchMode(m, b) {
  currentMode = m;
  document.querySelectorAll(".mode-btn").forEach(x => x.classList.remove("active-box"));
  if (b) b.classList.add("active-box");
  dispatchCommand("mode?set=" + m);
}

function setArmAngle(d) {
  document.getElementById("servoDeg").textContent = d;
  document.getElementById("armHeight").textContent = Math.round(12 + (d / 90) * 38);
  dispatchCommand("servo?angle=" + d);
}

function fireSpray(b) {
  if (burstsLeft <= 0 || tankLeft < 18) return;
  flashActiveBox(b);
  dispatchCommand("spray?ms=2000");
  burstsLeft--;
  tankLeft = Math.max(0, tankLeft - 18);
  document.getElementById("co2Pct").textContent = Math.round((burstsLeft / 160) * 100);
  document.getElementById("burstCount").textContent = burstsLeft;
  document.getElementById("co2Fill").style.width = Math.round((burstsLeft / 160) * 100) + "%";
  document.getElementById("tankVol").textContent = tankLeft;
  document.getElementById("tankFill").style.width = Math.round((tankLeft / 300) * 100) + "%";
}

function resetSupplies(b) {
  flashActiveBox(b);
  burstsLeft = 160;
  tankLeft = 300;
  document.getElementById("co2Pct").textContent = 100;
  document.getElementById("burstCount").textContent = 160;
  document.getElementById("co2Fill").style.width = "100%";
  document.getElementById("tankVol").textContent = 300;
  document.getElementById("tankFill").style.width = "100%";
  writeLog("CO2 & Tank Refilled.");
}

function emergencyStop(btn) {
  if (btn) flashActiveBox(btn);
  dispatchCommand("estop");
  if (currentMode === "auto") {
    currentMode = "manual";
    document.querySelectorAll(".mode-btn").forEach(x => x.classList.remove("active-box"));
    const manBtn = document.getElementById("tabManual");
    if (manBtn) manBtn.classList.add("active-box");
  }
  document.querySelectorAll(".dir-btn").forEach(b => b.classList.remove("active-box"));
  const canvas = document.getElementById("roverSimCanvas");
  if (canvas && canvas.style.display === "block") {
    toggleRoverSim(false);
  }
  writeLog("🛑 ESTOP: Motors, Relay & Auto-Mode halted!");
}

function calcFormula() {
  const v = Math.max(10, parseFloat(document.getElementById("mixVol").value) || 300);
  document.getElementById("outNeem").textContent = (v * 0.005).toFixed(1) + " ml";
  document.getElementById("outSoap").textContent = (v * 0.01).toFixed(1) + " ml";
  document.getElementById("outWater").textContent = (v * 0.985).toFixed(1) + " ml";
}

function toggleLang(btn) {
  currentLang = currentLang === "en" ? "ar" : "en";
  document.documentElement.dir = currentLang === "ar" ? "rtl" : "ltr";
  btn.textContent = currentLang === "ar" ? "English" : "عربي";
  document.querySelectorAll("[data-en]").forEach(el => {
    el.textContent = el.getAttribute("data-" + currentLang);
  });
  calcPHI();
}

function toggleTheme(btn) {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  btn.textContent = isDark ? (currentLang === "ar" ? "☀️ نهاري" : "☀️ Light") : (currentLang === "ar" ? "🌙 ليلي" : "🌙 Dark");
}

function speakText(text) {
  if (!("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const cleanText = text.replace(/[\u{1F300}-\u{1FAFF}]/gu, "").trim();
  const msg = new SpeechSynthesisUtterance(cleanText);
  msg.lang = currentLang === "ar" ? "ar-EG" : "en-US";
  msg.rate = 1.0;
  window.speechSynthesis.speak(msg);
}

function toggleVoiceMode(btn) {
  voiceModeActive = !voiceModeActive;
  btn.classList.toggle("active-box", voiceModeActive);
  btn.setAttribute("data-en", voiceModeActive ? "🔊 Voice Mode: ON" : "🔊 Voice Mode");
  btn.setAttribute("data-ar", voiceModeActive ? "🔊 الوضع الصوتي: مفعّل" : "🔊 الوضع الصوتي");
  btn.textContent = btn.getAttribute("data-" + currentLang);
  if (voiceModeActive) {
    speakText(currentLang === "ar" ? "تم تفعيل الوضع الصوتي، اضغط على أي زر أو نص لقراءته" : "Voice Mode enabled. Click any button or text to read it aloud.");
  } else {
    window.speechSynthesis.cancel();
    document.querySelectorAll(".voice-highlight").forEach(el => el.classList.remove("voice-highlight"));
  }
}

function setupVoiceReader() {
  document.addEventListener("click", (e) => {
    if (!voiceModeActive) return;
    if (e.target.closest("#voiceBtn")) return;
    const target = e.target.closest("button, h1, h2, h3, h4, p, li, .stat, .sdg-card, .rx-result, td, th");
    if (!target) return;
    document.querySelectorAll(".voice-highlight").forEach(el => el.classList.remove("voice-highlight"));
    target.classList.add("voice-highlight");
    speakText(target.innerText || target.textContent);
  }, true);
}

function toggleNightVision(btn) {
  nightVisionOn = !nightVisionOn;
  const vp = document.querySelector(".viewport");
  if (vp) vp.classList.toggle("night-vision", nightVisionOn);
  btn.classList.toggle("active-box", nightVisionOn);
  btn.setAttribute("data-en", nightVisionOn ? "🟢 Night Vision: ON" : "🟢 Night Vision: OFF");
  btn.setAttribute("data-ar", nightVisionOn ? "🟢 الرؤية الليلية: مفعّل" : "🟢 الرؤية الليلية: مغلق");
  btn.textContent = btn.getAttribute("data-" + currentLang);
  writeLog(nightVisionOn ? "Night Vision Filter Enabled (Low-Light Mode)." : "Night Vision Filter Disabled.");
}

function startGyroTelemetry() {
  setInterval(() => {
    const bar = document.getElementById("gyroBar");
    const txt = document.getElementById("gyroText");
    if (!bar || !txt) return;
    const pitch = (Math.random() * 4 - 2).toFixed(1);
    const roll = (Math.random() * 6 - 3).toFixed(1);
    const isWarning = Math.abs(roll) > 2.5;
    bar.style.transform = `translateX(${roll * 6}px) rotate(${roll * 2}deg)`;
    bar.style.background = isWarning ? "#f59e0b" : "#10b981";
    txt.textContent = `Pitch: ${pitch}° | Roll: ${roll}° (${isWarning ? "Uneven Soil" : "Stable"})`;
  }, 1500);
}

function calcPHI() {
  const cropEl = document.getElementById("phiCrop");
  if (!cropEl) return;
  const crop = cropEl.value;
  const sprays = Math.max(1, parseInt(document.getElementById("phiSprays").value) || 12);
  const cropsData = {
    tomato: {
      days: 14, toxPerSpray: 1.5,
      en: "<strong>Tomatoes Analysis:</strong> Chemical insecticides require a strict 14-day waiting period before harvest to avoid nerve-agent residues. Carbota's Neem + K-Soap formula leaves zero toxic residue—fruits can be washed and harvested the same hour.",
      ar: "<strong>تحليل الطماطم:</strong> تتطلب المبيدات الكيميائية فترة انتظار 14 يوماً قبل الجمع لتجنب متبقيات السموم. تركيبة كاربوتا (زيت النيم وصابون البوتاسيوم) آمنة 100% وتسمح بالحصاد في نفس اليوم."
    },
    cucumber: {
      days: 7, toxPerSpray: 1.2,
      en: "<strong>Cucumbers Analysis:</strong> Because cucumbers grow and are harvested every 2–3 days, a 7-day chemical PHI causes massive crop loss. Carbota allows continuous daily harvesting with zero chemical delay.",
      ar: "<strong>تحليل الخيار:</strong> لأن الخيار يُجمع كل يومين، فإن فترة الأمان الكيميائية (7 أيام) تسبب خسارة المحصول. كاربوتا يتيح الجمع اليومي المستمر دون أي توقف."
    },
    pepper: {
      days: 10, toxPerSpray: 1.4,
      en: "<strong>Bell Peppers Analysis:</strong> Export-grade peppers fail lab tests if chemical residues exceed limits. Carbota's 0-Day PHI guarantees 100% export-ready organic compliance.",
      ar: "<strong>تحليل الفلفل الألوان:</strong> الفلفل الموجه للتصدير يُرفض معملياً بسبب متبقيات المبيدات. فترة أمان كاربوتا (0 يوم) تضمن مطابقة المحصول لمواصفات التصدير العضوي."
    },
    strawberry: {
      days: 15, toxPerSpray: 1.8,
      en: "<strong>Strawberries Analysis:</strong> Porous fruits absorb toxic sprays deeply. Carbota protects delicate berries from Spider Mites with 0-day waiting time and zero soil contamination.",
      ar: "<strong>تحليل الفراولة:</strong> الثمار المسامية تمتص المبيدات الكيميائية بعمق. كاربوتا يحمي الفراولة من العنكبوت الأحمر بفترة أمان 0 يوم ودون تلويث التربة."
    }
  };
  const info = cropsData[crop] || cropsData.tomato;
  const totalLostDays = info.days * sprays;
  const soilSaved = (info.toxPerSpray * sprays).toFixed(1);
  document.getElementById("phiChemDays").textContent = currentLang === "ar"
    ? `${info.days} يوم (${totalLostDays} يوم/سنة)`
    : `${info.days} Days (${totalLostDays} Days/Yr)`;
  document.getElementById("phiCarbotaDays").textContent = currentLang === "ar"
    ? "0 يوم (حصاد فوري)"
    : "0 Days (Immediate)";
  document.getElementById("phiSoilSaved").textContent = currentLang === "ar"
    ? `${soilSaved} لتر سموم مُنعت`
    : `${soilSaved} Liters Saved`;
  document.getElementById("phiCropNote").innerHTML = info[currentLang];
}
