// utils/generateReferralCode.js
const generateReferralCode = (name = '') => {
  const prefix = name ? name.substring(0, 3).toUpperCase() : 'REF';
  return `${prefix}-${Date.now().toString().slice(-5)}`;
};

module.exports = generateReferralCode;
