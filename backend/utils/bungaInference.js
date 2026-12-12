const { spawn } = require('child_process');
const path = require('path');
const getPythonExecutable = require('./getPythonExecutable');

let workerState = null;
let nextRequestId = 0;
const pendingRequests = new Map();

const failWorker = (state, error) => {
  if (workerState !== state) return;
  workerState = null;

  if (!state.readySettled) {
    state.readySettled = true;
    state.rejectReady(error);
  }

  for (const [requestId, pending] of pendingRequests) {
    if (pending.state !== state) continue;
    clearTimeout(pending.timeout);
    pendingRequests.delete(requestId);
    pending.reject(error);
  }
};

const startWorker = (modelPath) => {
  if (workerState) return workerState.ready;

  const scriptPath = path.join(__dirname, 'predict_bunga_dual_models.py');
  const python = spawn(getPythonExecutable(), [scriptPath, '--worker', modelPath], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  let resolveReady;
  let rejectReady;
  const state = {
    child: python,
    buffer: '',
    readySettled: false,
    ready: new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    }),
    resolveReady: null,
    rejectReady: null
  };
  state.resolveReady = resolveReady;
  state.rejectReady = rejectReady;
  workerState = state;

  python.stdout.on('data', (chunk) => {
    state.buffer += chunk.toString();
    const lines = state.buffer.split(/\r?\n/);
    state.buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      if (!line.trimStart().startsWith('{')) continue;

      let message;
      try {
        message = JSON.parse(line);
      } catch (error) {
        console.error('Bunga inference worker returned invalid JSON:', error.message);
        continue;
      }

      if (message.ready === true) {
        if (!state.readySettled) {
          state.readySettled = true;
          state.resolveReady();
        }
        console.log('✅ Bunga inference worker loaded and ready');
        continue;
      }

      if (message.ready === false) {
        failWorker(state, new Error(message.error || 'Failed to load bunga model'));
        python.kill();
        continue;
      }

      const requestId = String(message.requestId);
      const pending = pendingRequests.get(requestId);
      if (!pending || pending.state !== state) continue;

      clearTimeout(pending.timeout);
      pendingRequests.delete(requestId);
      pending.resolve(message.result);
    }
  });

  python.stderr.on('data', (chunk) => {
    console.error(`[Bunga Python] ${chunk.toString().trimEnd()}`);
  });

  python.on('error', (error) => {
    failWorker(state, error);
  });

  python.on('close', (code) => {
    failWorker(state, new Error(`Bunga inference worker exited (${code})`));
  });

  return state.ready;
};

const predictBunga = async (imagePath, modelPath) => {
  await startWorker(modelPath);
  const state = workerState;
  if (!state) throw new Error('Bunga inference worker is not running');

  const requestId = String(++nextRequestId);
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      const error = new Error('Bunga inference timed out');
      failWorker(state, error);
      state.child.kill();
    }, 120000);

    pendingRequests.set(requestId, { state, resolve, reject, timeout });
    state.child.stdin.write(
      `${JSON.stringify({ requestId, image_path: imagePath })}\n`,
      (error) => {
        if (!error) return;
        const pending = pendingRequests.get(requestId);
        if (!pending) return;
        clearTimeout(pending.timeout);
        pendingRequests.delete(requestId);
        pending.reject(error);
      }
    );
  });
};

process.once('exit', () => {
  if (workerState) workerState.child.kill();
});

module.exports = predictBunga;
