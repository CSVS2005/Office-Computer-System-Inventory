const { pool } = require('../config/db');
(async () => {
  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM system_unit');
    console.log(JSON.stringify(cols, null, 2));
  } catch (error) {
    console.error(error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
})();