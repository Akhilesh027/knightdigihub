const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const CartItemSchema = new Schema({
  userId: { type: String, ref: 'User' }, // no unique here
  vendorId: { type: String, ref: 'Vendor' }, // no unique here
  productId: { type: Schema.Types.ObjectId, required: true, ref: 'Product' },
  quantity: { type: Number, required: true, default: 1 },
  productDetails: {
    name: String,
    price: Number,
    image: [String],
  }
});


module.exports = mongoose.model('Cart', CartItemSchema);
