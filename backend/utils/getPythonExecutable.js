const fs = require('fs');
const path = require('path');

const getPythonExecutable = () => {
  if (process.env.PYTHON_EXE) {
    return process.env.PYTHON_EXE;
  }

  const virtualenvPython = path.join(
    __dirname,
    '..',
    '.venv',
    process.platform === 'win32' ? 'Scripts' : 'bin',
    process.platform === 'win32' ? 'python.exe' : 'python'
  );

  return fs.existsSync(virtualenvPython) ? virtualenvPython : 'python';
};

module.exports = getPythonExecutable;
