const fs = require('fs');
const path = require('path');

const getBungaPythonExecutable = () => {
    if (process.env.PYTHON_EXE) {
        return process.env.PYTHON_EXE;
    }

    const virtualenvDirectory = process.platform === 'win32' ? 'Scripts' : 'bin';
    const executableName = process.platform === 'win32' ? 'python.exe' : 'python';
    const virtualenvCandidates = [
        path.join(__dirname, '..', '.venv', virtualenvDirectory, executableName),
        path.join(__dirname, '..', '..', 'backend', '.venv', virtualenvDirectory, executableName)
    ];
    const virtualenvPython = virtualenvCandidates.find((candidate) => fs.existsSync(candidate));

    return virtualenvPython || 'python';
};

module.exports = getBungaPythonExecutable;
