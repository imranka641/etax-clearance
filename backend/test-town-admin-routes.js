const axios = require('axios');

async function testRoutes() {
    const apiBaseUrl = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');
    const email = process.env.TEST_TOWN_ADMIN_EMAIL;
    const password = process.env.TEST_TOWN_ADMIN_PASSWORD;
    const tccId = process.env.TEST_TCC_ID;

    if (!email || !password || !tccId) {
        throw new Error('Set TEST_TOWN_ADMIN_EMAIL, TEST_TOWN_ADMIN_PASSWORD, and TEST_TCC_ID.');
    }

    const loginResponse = await axios.post(`${apiBaseUrl}/auth/login`, { email, password });
    const token = loginResponse.data.token;
    if (!token) {
        throw new Error('Login response did not include an authentication token.');
    }

    const response = await axios.get(`${apiBaseUrl}/town-admin/tcc-review/${encodeURIComponent(tccId)}`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Town admin TCC review route responded successfully.');
    return response.data;
}

testRoutes().catch((error) => {
    console.error('Town admin route check failed:', error.response?.data || error.message);
    process.exitCode = 1;
});
