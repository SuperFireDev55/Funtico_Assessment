const jwt = require('jsonwebtoken');
const { secretKey } = require('../config/config');

const generateToken = (payload, options = {}) => {
  return jwt.sign(payload, secretKey, { algorithm: 'HS256', ...options });
};

const verifyToken = (token) => {
  return jwt.verify(token, secretKey);
};

module.exports = { generateToken, verifyToken };
