const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: [true, 'Vendor ID is required']
  },
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [120, 'Product name cannot exceed 120 characters'],
  },
  brand: {
    type: String,
    required: [true, 'Brand name is required'],
    trim: true,
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0.01, 'Price must be greater than 0'],
  },
  originalPrice: {
    type: Number,
    min: [0.01, 'Original price must be greater than 0'],
    validate: {
      validator: function (value) {
        return value >= this.price;
      },
      message: 'Original price must be greater than or equal to current price'
    }
  },
  discountPercentage: {
    type: Number,
    min: [0, 'Discount cannot be negative'],
    max: [100, 'Discount cannot exceed 100%'],
  },
  rating: {
    type: Number,
    default: 0,
    min: [0, 'Rating cannot be negative'],
    max: [5, 'Rating cannot exceed 5'],
  },
  reviewCount: {
    type: Number,
    default: 0,
    min: [0, 'Review count cannot be negative'],
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
  },
  features: {
    type: [String],
    default: [],
    validate: {
      validator: function (features) {
        return features.length <= 20;
      },
      message: 'Cannot have more than 20 features'
    }
  },
  colors: {
    type: [String],
    default: [],
    validate: {
      validator: function (colors) {
        return colors.length <= 10;
      },
      message: 'Cannot have more than 10 color options'
    }
  },
  sizes: {
    type: [String],
    default: [],
    validate: {
      validator: function (sizes) {
        return sizes.length <= 20;
      },
      message: 'Cannot have more than 20 size options'
    }
  },
  deliveryInfo: {
    type: String,
    default: 'Standard delivery within 5-7 business days',
  },
  returnPolicy: {
    type: String,
    default: '30 days return policy',
  },
  stock: {
    type: Number,
    required: [true, 'Stock quantity is required'],
    min: [0, 'Stock cannot be negative'],
    default: 0,
  },
  category: {
  type: String,
  enum: [
    'Grocery',
    'Mobiles',
    'Fashion',
    'Home',
    'Appliances',
    'Travel',
    'Toys',
    'Beauty'
  ],
  required: [true, 'Category is required'],
},

  subcategory: {
    type: String,
    trim: true,
  },
  tags: {
    type: [String],
    default: [],
  },
  status: { 
    type: String, 
    enum: ['Live', 'Draft','assigned'], 
    default: 'draft' 
  },
images: {
  type: [String],
  default: [],
},
  // ADDED: Array of offer product references
  offers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'OfferProduct'
  }],
  isFeatured: {
    type: Boolean,
    default: false,
  },
  isBestSeller: {
    type: Boolean,
    default: false,
  },
  isNewArrival: {
    type: Boolean,
    default: false,
  },
  sku: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
  },
  weight: {
    type: Number,
    min: [0, 'Weight cannot be negative'],
  },
  dimensions: {
    length: Number,
    width: Number,
    height: Number,
  },
  
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// ADDED: Virtual for offer products population
productSchema.virtual('offerProducts', {
  ref: 'OfferProduct',
  localField: 'offers',
  foreignField: '_id',
  justOne: false
});

// Existing discount calculation
productSchema.virtual('calculatedDiscount').get(function () {
  if (this.originalPrice && this.price < this.originalPrice) {
    return Math.round(((this.originalPrice - this.price) / this.originalPrice) * 100);
  }
  return 0;
});

productSchema.pre('save', function (next) {
  if (this.isModified('price') || this.isModified('originalPrice')) {
    if (this.originalPrice && this.price < this.originalPrice) {
      this.discountPercentage = Math.round(
        ((this.originalPrice - this.price) / this.originalPrice) * 100
      );
    } else {
      this.discountPercentage = 0;
      this.originalPrice = undefined;
    }
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);