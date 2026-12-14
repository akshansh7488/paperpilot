// Deterministic signal measurements. These are observations, not clinical scores.
function measureAudio(samples, sampleRate) {
  if (!samples?.length || !Number.isFinite(sampleRate) || sampleRate <= 0) throw new Error("Audio could not be decoded.");
  const duration = samples.length / sampleRate;
  const frameSize = Math.max(1, Math.round(sampleRate * 0.02));
  const levels = [];
  let clipped = 0;
  for (let offset = 0; offset < samples.length; offset += frameSize) {
    let power = 0;
    const end = Math.min(samples.length, offset + frameSize);
    for (let i = offset; i < end; i++) { power += samples[i] * samples[i]; if (Math.abs(samples[i]) >= 0.99) clipped++; }
    levels.push(Math.sqrt(power / (end - offset)));
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.2)] || 0;
  const peak = sorted[sorted.length - 1] || 0;
  const threshold = Math.max(0.018, floor * 2.5);
  const active = levels.map((level) => level > threshold);
  const activeSeconds = active.filter(Boolean).length * frameSize / sampleRate;
  let pauses = 0; let quietFrames = 0; let started = false;
  for (const frame of active) {
    if (frame) { if (started && quietFrames * frameSize / sampleRate >= 0.3) pauses++; quietFrames = 0; started = true; }
    else if (started) quietFrames++;
  }
  const clippingPercent = clipped / samples.length * 100;
  const issues = [];
  if (duration < 8) issues.push("The sample is under eight seconds.");
  if (activeSeconds < 3) issues.push("Too little clear sound was detected.");
  if (peak < 0.025) issues.push("The recording is very quiet.");
  if (clippingPercent > 1) issues.push("The microphone signal may be distorted.");
  if (floor > 0.06) issues.push("Background sound may interfere with review.");
  return { duration, activeSeconds: Math.min(duration, activeSeconds), pauses, clippingPercent, issues, quality: issues.length ? "Please record again" : "Usable for a basic acoustic summary", threshold };
}

window.measureAudio = measureAudio;
