const bufferMod = require('buffer');
if (!bufferMod.SlowBuffer) {
    bufferMod.SlowBuffer = bufferMod.Buffer;
}

let app;
let loadError = null;

try {
    app = require('../index');
} catch (err) {
    loadError = err;
    console.error('Startup error:', err);
}

module.exports = (req, res) => {
    if (loadError) {
        return res.status(500).send(`Startup error: ${loadError.stack || loadError.message}`);
    }
    return app(req, res);
};
