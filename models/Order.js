// models/Order.js
const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    customer: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, required: true, trim: true },
      address: {
        street: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true },
        state: { type: String, required: true, trim: true },
        postalCode: { type: String, required: true, trim: true },
        country: { type: String, default: "India", trim: true }
      }
    },

    products: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: false },
        vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor" },
        name: { type: String, required: true, trim: true },
        brand: { type: String, trim: true },
        price: { type: Number, required: true },
        originalPrice: Number,
        discountPercentage: Number,
        calculatedDiscount: Number,
        rating: Number,
        reviewCount: Number,
        description: String,
        features: [String],
        colors: [String],
        sizes: [String],
        deliveryInfo: String,
        returnPolicy: String,
        stock: Number,
        category: String,
        tags: [String],
        status: { type: String, trim: true },
        isFeatured: Boolean,
        isBestSeller: Boolean,
        isNewArrival: Boolean,
        image: [String],
        quantity: { type: Number, default: 1, min: 1 }
      }
    ],
 offers: [{
    offerId: { type: mongoose.Schema.Types.ObjectId, ref: "OfferProduct", required: false },
    name: String,
    price: Number,
    quantity: Number,
    image: String,
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor" },
    offerId: mongoose.Schema.Types.ObjectId, // Reference to the original offer
  }],
    paymentInfo: {
      method: { type: String, required: true, trim: true }, // e.g., "Credit Card", "UPI"
      transactionId: { type: String, index: true },
      amountPaid: { type: Number, required: true },
      paymentStatus: {
        type: String,
        enum: ["Pending", "Paid", "Failed", "Refunded"],
        default: "Pending"
      }
    },
redeemedCredits:{
  type:String,
},
    orderStatus: {
      type: String,
      enum: ["Pending", "Processing", "Shipped", "Delivered", "Cancelled", "Returned"],
      default: "Pending"
    },

    notes: { type: String, trim: true }
  },
  { timestamps: true }
);
module.exports = mongoose.model("Order", orderSchema);
