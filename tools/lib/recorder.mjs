// High-quality page video: JPEG frames straight from Chrome (CDP screencast) piped into ffmpeg.
// Playwright's built-in recordVideo encodes VP8 at 1 Mbit/s in its fastest mode, which smears text
// while scrolling; here the encoder and its quality are ours.
//   H.264 .mp4 (CRF 18) when a full ffmpeg with libx264 is on PATH,
//   otherwise VP8 .webm at a high bitrate through the ffmpeg that Playwright downloads.
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';

// Where Playwright keeps its downloads (browsers and ffmpeg), per OS.
export function playwrightCacheDir() {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.PLAYWRIGHT_BROWSERS_PATH !== '0') return process.env.PLAYWRIGHT_BROWSERS_PATH;
  const home = process.env.HOME || process.env.USERPROFILE || '';
  if (process.platform === 'win32') return path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'ms-playwright');
  if (process.platform === 'darwin') return path.join(home, 'Library', 'Caches', 'ms-playwright');
  return path.join(process.env.XDG_CACHE_HOME || path.join(home, '.cache'), 'ms-playwright');
}

// Playwright's own ffmpeg binaries, newest revision first: [{ file, size }].
function playwrightFfmpegs() {
  const cache = playwrightCacheDir();
  const found = [];
  try {
    const dirs = readdirSync(cache).filter((d) => /^ffmpeg-\d+$/.test(d)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const d of dirs) {
      for (const f of readdirSync(path.join(cache, d)).filter((f) => /^ffmpeg-(win64\.exe|linux|mac)$/.test(f))) {
        const file = path.join(cache, d, f);
        found.push({ file, size: statSync(file).size });
      }
    }
  } catch {
    /* no cache folder */
  }
  return found;
}

const runs = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return r.status === 0 ? r.stdout : null;
};

// Picks the encoder. Returns { kind: 'mp4'|'webm', cmd, label } or { error, help: [lines] }.
export function findEncoder({ webm = false } = {}) {
  if (!webm) {
    const encoders = runs('ffmpeg', ['-hide_banner', '-encoders']);
    if (encoders && /libx264/.test(encoders)) return { kind: 'mp4', cmd: 'ffmpeg', label: 'ffmpeg on PATH, H.264' };
  }
  const own = playwrightFfmpegs();
  for (const { file } of own) if (runs(file, ['-hide_banner', '-version']) !== null) return { kind: 'webm', cmd: file, label: "Playwright's ffmpeg, VP8" };
  const cache = playwrightCacheDir();
  const help = [
    "Video needs ffmpeg: either a full ffmpeg on PATH (gives .mp4) or the one Playwright downloads (gives .webm).",
    own.length ? `Playwright's ffmpeg is damaged: ${own.map((f) => `${f.file} (${(f.size / 1048576).toFixed(1)} MB)`).join('; ')}` : `No Playwright ffmpeg in ${cache}`,
    'Fix one of these, then run the command again:',
  ];
  if (process.platform === 'win32') {
    help.push('  winget install Gyan.FFmpeg            (then open a new PowerShell window)');
    help.push(`  or: Remove-Item -Recurse -Force "${path.join(cache, 'ffmpeg-*')}"; cd tools; npx playwright install ffmpeg; cd ..`);
  } else {
    help.push('  install ffmpeg with your package manager (apt install ffmpeg / brew install ffmpeg)');
    help.push(`  or: rm -rf "${cache}"/ffmpeg-* && cd tools && npx playwright install ffmpeg && cd ..`);
  }
  return { error: 'no working ffmpeg', help };
}

function encoderArgs(encoder, fps, width, height, file) {
  const input = ['-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0', '-an'];
  const even = `pad=ceil(iw/2)*2:ceil(ih/2)*2`;
  if (encoder.kind === 'mp4') return [...input, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-vf', even, '-movflags', '+faststart', '-y', file];
  // Realtime VP8 at ~0.15 bit per pixel per frame (1440×900@30 ≈ 6 Mbit/s) with a low quantizer
  // floor: text stays crisp while scrolling. Playwright's default is 1 Mbit/s.
  const bitrate = Math.max(4, Math.round((width * height * fps * 0.15) / 1e6));
  const threads = String(Math.min(8, availableParallelism()));
  return [...input, '-c:v', 'vp8', '-b:v', `${bitrate}M`, '-crf', '10', '-qmin', '0', '-qmax', '40', '-deadline', 'realtime', '-speed', '8', '-threads', threads, '-auto-alt-ref', '0', '-vf', even, '-y', file];
}

// Starts recording `page` into `file`. Returns { now(), stop() }:
//   now()  → seconds since the video's first frame (for chapters)
//   stop() → Promise<{ seconds, frames, captured }>
export async function startRecording(page, file, { encoder, fps = 30, width, height, quality = 92 }) {
  const proc = spawn(encoder.cmd, encoderArgs(encoder, fps, width, height, file), { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (d) => (stderr += d));
  const exited = new Promise((resolve) => proc.on('close', (code) => resolve(code)));
  proc.on('error', (err) => (stderr += String(err.message)));
  // Frames are queued for the encoder without waiting, so a slow encoder never slows the capture;
  // only a very large backlog makes the capture wait.
  const BACKLOG = 768 * 1024 * 1024; // bytes queued in the encoder's input (repeated frames share memory)
  const write = (buf) => {
    if (!proc.stdin.destroyed) proc.stdin.write(buf);
  };
  const drained = () => (proc.stdin.writableLength > BACKLOG && !proc.stdin.destroyed ? new Promise((r) => proc.stdin.once('drain', r)) : null);

  const cdp = await page.context().newCDPSession(page);
  let start = null; // epoch seconds of the first frame
  let last = null;
  let written = 0;
  let captured = 0;
  let queue = Promise.resolve();
  // Each frame is held until the next one arrives, then written as many times as its real
  // duration needs, so the video runs at true speed even when the page is still.
  cdp.on('Page.screencastFrame', (f) => {
    const ts = f.metadata?.timestamp ?? Date.now() / 1000;
    const buf = Buffer.from(f.data, 'base64');
    queue = queue.then(async () => {
      captured++;
      if (start === null) start = ts;
      if (last) {
        const target = Math.round((ts - start) * fps);
        while (written < target) {
          write(last);
          written++;
        }
      }
      last = buf;
      await drained();
      await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    });
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality, maxWidth: width, maxHeight: height, everyNthFrame: 1 });

  return {
    now: () => (start === null ? 0 : Math.max(0, Date.now() / 1000 - start)),
    async stop() {
      const end = Date.now() / 1000;
      await cdp.send('Page.stopScreencast').catch(() => {});
      await queue;
      if (last) {
        const target = Math.max(written + 1, Math.round((end - start) * fps));
        while (written < target) {
          write(last);
          written++;
        }
      }
      proc.stdin.end(); // the encoder finishes its backlog before it exits
      const code = await exited;
      await cdp.detach().catch(() => {});
      if (code !== 0 || !existsSync(file)) throw new Error(`encoder failed (${code}): ${stderr.trim().split('\n')[0] || 'no output'}`);
      return { seconds: written / fps, frames: written, captured };
    },
  };
}
