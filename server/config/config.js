require('dotenv').config();

module.exports = {
  secretKey: process.env.JWT_SECRET || 'dev-secret-key',
  localDB: process.env.MONGODB_URI || 'mongodb://localhost/realestatedb'
};
