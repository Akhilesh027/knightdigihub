const mongoose = require('mongoose');

const offerProductSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  image: String,
  description: String,
  discountPercentage: Number,
  validity: Date,
  category: String,
  terms: String,
  
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('OfferProduct', offerProductSchema);