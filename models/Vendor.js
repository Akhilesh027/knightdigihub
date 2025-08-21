const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
  name: { type: String },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  subscriptionPlan: { 
    type: String, 
    enum: ['none', 'monthly', 'yearly', 'lifetime'], 
    default: 'none' 
  },
  // other fields
}, { timestamps: true });

module.exports = mongoose.model('Vendor', vendorSchema);
