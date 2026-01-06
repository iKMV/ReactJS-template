import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const config = {
  user: process.env.MSSQL_USER,
  password: process.env.MSSQL_PASSWORD,
  server: process.env.MSSQL_SERVER,
  database: process.env.MSSQL_DATABASE,
  options: {
    encrypt: process.env.MSSQL_ENCRYPT === 'true',
    trustServerCertificate: process.env.MSSQL_TRUST_SERVER_CERTIFICATE === 'true',
  },
};

const pool = new sql.ConnectionPool(config);
const poolConnect = pool.connect();

// Test the database connection
const testConnection = async () => {
  try {
    await poolConnect;
    console.log('Connected to SQL Server');
    return true;
  } catch (err) {
    console.error('Database connection failed:', err);
    return false;
  }
};

// Execute a SQL query
const query = async (sqlQuery, params = []) => {
  try {
    await poolConnect;
    const request = pool.request();
    
    // Add parameters to the request
    params.forEach(param => {
      request.input(param.name, param.type, param.value);
    });
    
    const result = await request.query(sqlQuery);
    return result.recordset;
  } catch (err) {
    console.error('SQL query error:', err);
    throw err;
  }
};

export { pool, poolConnect, testConnection, query };

// Test connection on startup
testConnection().then(connected => {
  if (!connected) {
    console.error('Failed to connect to the database. Please check your connection settings.');
  }
});
