const bcrypt = require('bcryptjs');

async function generateHash() {
    const password = process.env.PASSWORD_TO_HASH;
    if (!password) {
        throw new Error('Set PASSWORD_TO_HASH in the environment before running this script.');
    }

    const hash = await bcrypt.hash(password, 10);
    console.log(hash);
}

generateHash().catch((error) => {
    console.error('Unable to generate password hash:', error.message);
    process.exitCode = 1;
});
