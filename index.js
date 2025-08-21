const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const Vendor = require('./models/Vendor.js');
const authenticateToken = require('./middleware/authMiddleware.js');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Product = require('./models/Product.js');
const User = require('./models/User.js');
const Order = require('./models/Order.js');
const Cart = require('./models/Cart.js');
const Wishlist = require('./models/Wishlist.js');
const ShippingAddress = require('./models/Address.js');
const Address = require('./models/Address.js');
const OfferProduct = require('./models/OfferProduct.js');
const Subscription = require('./models/Subscription.js');
const Referral = require('./models/Referral.js');
const generateReferralCode  = require('./utils/generateReferralCode.js');
const multer = require('multer');
const { storage } = require('./utils/cloudinaryConfig.js');
const upload = multer({ storage });
const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.json());

// MongoDB Connection
mongoose.connect('mongodb+srv://akhileshreddy811:8cpbc7TDWUk8Dho0@cluster0.wgoes5e.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected'))
.catch((err) => console.error('MongoDB connection error:', err));

app.post('/api/vendors/register', async (req, res) => {
  const { name, email, password } = req.body;
  const existingVendor = await Vendor.findOne({ email });
  if (existingVendor) return res.status(400).json({ message: 'Vendor already exists' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const vendor = new Vendor({ name, email, password: hashedPassword });
  await vendor.save();

  res.status(201).json({ message: 'Vendor registered successfully' });
});
app.get("/api/vendor", async (req, res) => {
  try {
    const vendors = await Vendor.find();
    res.json(vendors);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
// Login
app.post('/api/vendors/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const vendor = await Vendor.findOne({ email });
    if (!vendor) {
      return res.status(400).json({ message: 'Vendor not found' });
    }

    const isMatch = await bcrypt.compare(password, vendor.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: vendor._id }, 'BANNU9', { expiresIn: '1d' });

    // Make sure "vendor" object matches what frontend expects
    res.json({
      token,
      vendor: {
        _id: vendor._id.toString(),
        name: vendor.name,
        email: vendor.email
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});
app.post("/api/vendors/subscribe", async (req, res) => {
  try {
    const { vendorId, plan } = req.body;

    if (!vendorId || !plan) {
      return res.status(400).json({ success: false, message: "Vendor ID and plan are required" });
    }

    // Check if vendor exists
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ success: false, message: "Vendor not found" });
    }

    // Calculate endDate based on plan
    let endDate = new Date();
    if (plan === "monthly") {
      endDate.setMonth(endDate.getMonth() + 1);
    } else if (plan === "yearly") {
      endDate.setFullYear(endDate.getFullYear() + 1);
    } else if (plan === "lifetime") {
      endDate = null; // Lifetime subscription
    }

    // Save subscription record
    const subscription = new Subscription({
      vendorId,
      plan,
      startDate: new Date(),
      endDate,
    });

    await subscription.save();

    // Update vendor's subscriptionPlan
    vendor.subscriptionPlan = plan;
    await vendor.save();

    return res.status(200).json({ 
      success: true, 
      message: "Subscription created successfully", 
      subscription,
      updatedVendor: vendor
    });

  } catch (error) {
    console.error("Subscription error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Get subscription plan for a vendor
app.get('/api/vendors/:vendorId/subscription', async (req, res) => {
  try {
    const { vendorId } = req.params;

    const vendor = await Vendor.findById(vendorId).select('subscriptionPlan');
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    res.json({ plan: vendor.subscriptionPlan || 'none' });
  } catch (error) {
    console.error('Error fetching vendor subscription:', error);
    res.status(500).json({ message: 'Server error' });
  }
});
// POST /api/product/add
// Add Product
app.post('/api/product/add', upload.array('images', 10), async (req, res) => {
  try {
    const {
      productId,
      name,
      brand,
      price,
      originalPrice,
      rating,
      reviews,
      description,
      features,
      colors,
      sizes,
      deliveryInfo,
      returnPolicy,
      stock,
      category,
      subcategory, // ✅ added here
      status,
      vendorId,
      vendorName,
      tags,
      sku,
      weight,
      dimensions,
  
      isFeatured,
      isBestSeller,
      isNewArrival
    } = req.body;

    // Validate required fields
    if (!name || !brand || !price || !stock || !category || !vendorId) {
      return res.status(400).json({ message: 'Missing required fields.' });
    }
    if (!productId && (!req.files || req.files.length === 0)) {
      return res.status(400).json({ message: 'At least one image is required for new products.' });
    }

    // Build product data
    const productData = {
      name,
      brand,
      price: parseFloat(price),
      originalPrice: originalPrice ? parseFloat(originalPrice) : undefined,
      rating: rating ? parseFloat(rating) : 0,
      reviews: reviews ? parseInt(reviews) : 0,
      description,
      features: features ? JSON.parse(features) : [],
      colors: colors ? JSON.parse(colors) : [],
      sizes: sizes ? JSON.parse(sizes) : [],
      deliveryInfo,
      returnPolicy,
      stock: parseInt(stock),
      category,
      subcategory, // ✅ save subcategory if provided
      status: status || 'Draft',
      vendorId,
      vendorName,
      tags: tags ? JSON.parse(tags) : [],
      sku,
      weight: weight ? parseFloat(weight) : undefined,
      dimensions: dimensions ? JSON.parse(dimensions) : {},
      isFeatured: isFeatured === 'true',      // ✅ convert string to boolean
      isBestSeller: isBestSeller === 'true',  // ✅
      isNewArrival: isNewArrival === 'true',  // ✅
    };

    // Handle multiple Cloudinary URLs
    if (req.files && req.files.length > 0) {
      productData.images = req.files.map(file => file.path);
    }

    let product;
    if (productId) {
      // Update existing product
      product = await Product.findByIdAndUpdate(productId, productData, { new: true });
      if (!product) {
        return res.status(404).json({ message: 'Product not found.' });
      }
    } else {
      // Create new product
      product = new Product(productData);
      await product.save();
    }

    res.status(201).json({
      message: productId ? 'Product updated successfully' : 'Product added successfully',
      product
    });

  } catch (error) {
    console.error('Add/Update Product Error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});



app.put('/api/product/:id', upload.single('image'), async (req, res) => {
  try {
    const {
      name,
      brand,
      price,
      originalPrice,
      rating,
      reviews,
      description,
      features,
      colors,
      sizes,
      deliveryInfo,
      returnPolicy,
      stock,
      category,
      subcategory,
      status
    } = req.body;

    const updateData = {
      name,
      brand,
      price,
      originalPrice,
      rating: rating || 0,
      reviews: reviews || 0,
      description,
      features: features ? JSON.parse(features) : [],
      colors: colors ? JSON.parse(colors) : [],
      sizes: sizes ? JSON.parse(sizes) : [],
      deliveryInfo,
      returnPolicy,
      stock,
      category,
      subcategory,
      status,
    };

    if (req.file) {
      updateData.image = `/uploads/${req.file.filename}`;
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true });

    if (!product) return res.status(404).json({ message: 'Product not found' });

    res.json({ message: 'Product updated', product });
  } catch (err) {
    console.error('Update Error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});
app.get('/api/product', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json({ products });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});
// Example route: /api/products?category=Mobile&subcategory=Smartphones
app.get("/api/products/category", async (req, res) => {
  try {
    const { category, subcategory } = req.query;

    let query = {};
    if (category) query.category = category;
    if (subcategory) query.subcategory = subcategory;

    const products = await Product.find(query); // Sequelize → Product.findAll({ where: query })
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

app.patch("/api/products/:id/status", async (req, res) => {
  const { status } = req.body;
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Not found" });
  
  product.status = status;
  await product.save();

  // If approved, save in productapproved table
  if (status === "active") {
    await ProductApproved.create({
      name: product.name,
      vendor: product.vendor,
      price: product.price,
      stock: product.stock
    });
  }

  res.json(product);
});
app.get("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    console.error("Error fetching product details:", error);
    res.status(500).json({ message: "Server error" });
  }
});
app.delete('/api/product/:id', async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});
app.post('/api/user/register', async (req, res) => {
  const { name, email, phone, password, confirmPassword, referralCode } = req.body;

  if (!name || !email || !phone || !password || !confirmPassword)
    return res.status(400).json({ message: 'All fields are required' });

  if (password !== confirmPassword)
    return res.status(400).json({ message: 'Passwords do not match' });

  try {
    // Check existing email
    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ message: 'Email already exists' });

    // (Optional) also check existing phone:
    const phoneUser = await User.findOne({ phone });
    if (phoneUser)
      return res.status(400).json({ message: 'Phone number already in use' });

    // Save new user with phone
    const newUser = new User({ name, email, phone, password });
    const savedUser = await newUser.save();

    // Generate referral code for new user
    const newReferralCode = generateReferralCode(name);
    const referralDoc = new Referral({
      userId: savedUser._id,
      referralCode: newReferralCode,
      totalReferrals: 0,
      successfulReferrals: 0,
      pendingReferrals: 0,
      earnedCredits: 0,
      walletBalance: 0,
      history: []
    });
    await referralDoc.save();

    // If referral code is used
    if (referralCode) {
      const referrer = await Referral.findOne({ referralCode });
      if (referrer) {
        const referralBonus = 50; // Example credit amount

        // Update referrer stats
        referrer.totalReferrals += 1;
        referrer.successfulReferrals += 1;
        referrer.earnedCredits += referralBonus;
        referrer.walletBalance += referralBonus;
        referrer.history.push({
          type: 'Referral Earned',
          referredUserId: savedUser._id,
          credits: referralBonus,
          date: new Date()
        });
        await referrer.save();

        // Update referred user wallet (optional)
        referralDoc.walletBalance += referralBonus;
        referralDoc.history.push({
          type: 'Referral Bonus Received',
          fromUserId: referrer.userId,
          credits: referralBonus,
          date: new Date()
        });
        await referralDoc.save();
      }
    }

    res.status(201).json({
      message: 'User registered successfully',
      referralCode: newReferralCode
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/user/login', async (req, res) => {
  const { email, password } = req.body;

  // Basic validation
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }

  try {
    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password' });
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role || 'user' },
      'BANNU9',
      { expiresIn: '1d' }
    );

    // Respond with token and user data
    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'user'
      }
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});
app.get('/api/user/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id, {
      attributes: ['id', 'name', 'email', 'role', 'createdAt'] // only required fields
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }


    res.json(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ message: 'Server error' });
  }
});
app.post('/api/orders', async (req, res) => {
  try {
    const {
      userId,
      products,
      offers,              // offers array
      customer,
      paymentMethod,
      shippingAddress,
      totalAmount,
      redeemedCredits
    } = req.body;

    // Validate
    if (!products || !Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Products are required for the order."
      });
    }

    // Map normal products
    const orderItems = products.map(p => ({
      productId: p._id || p.id,
      vendorId: p.vendorId || null,
      name: p.name || "",
      price: p.price || 0,
      quantity: p.quantity || 1,
      image: p.image || ""
    }));

    // Map offers if exist
    let offerItems = [];
    if (Array.isArray(offers) && offers.length > 0) {
      offerItems = offers.map(o => ({
        offerId: o._id || o.offerId,    // consistent ID
        vendorId: o.vendorId || null,
        name: o.name || "",
        price: o.price || 0,
        quantity: o.quantity || 1,
        image: o.image || "",
        type: 'offer'
      }));
    }

    // Build order object
    const order = new Order({
      userId,
      products: orderItems,
      offers: offerItems,
      customer: {
        name: customer?.name || "",
        email: customer?.email || "",
        phone: customer?.phone || "",
        address: {
          street: shippingAddress?.street || "",
          city: shippingAddress?.city || "",
          state: shippingAddress?.state || "",
          postalCode: shippingAddress?.postalCode || "",
          country: shippingAddress?.country || customer?.address?.country || ""
        }
      },
      paymentInfo: {
        method: paymentMethod || "",
        amountPaid: totalAmount || 0
      },
      totalAmount,
      redeemedCredits,
      status: "Pending"  // default status
      // no need to set createdAt because Mongoose can handle it
    });

    const savedOrder = await order.save();

    return res.status(201).json({
      success: true,
      orderId: savedOrder._id,
      message: "Order placed successfully"
    });

  } catch (error) {
    console.error("Order creation error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
      details: error.errors || null
    });
  }
});
app.get('/api/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
app.get('/api/orders/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });

    if (!orders.length) {
      return res.status(404).json({ success: false, message: "No orders found for this user." });
    }

    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
app.get('/api/orders/vendor/:vendorId', async (req, res) => {
  try {
    const { vendorId } = req.params;
    const orders = await Order.find({ "products.vendorId": vendorId }).sort({ createdAt: -1 });

    if (!orders.length) {
      return res.status(404).json({ success: false, message: "No orders found for this vendor." });
    }

    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
app.post('/api/cart/add', async (req, res) => {
  try {
    const { userId, productId, quantity, productDetails, vendorId } = req.body;

    if (!userId || !productId || !quantity || !vendorId) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Check if item exists already for same vendor
    const existingItem = await Cart.findOne({ userId, productId, vendorId });

    if (existingItem) {
      // Update quantity
      existingItem.quantity += quantity;
      await existingItem.save();
      return res.status(200).json({
        message: 'Cart item quantity updated',
        cartItem: existingItem
      });
    } else {
      // Create new cart item
      const newItem = new Cart({
        userId,
        productId,
        quantity,
        productDetails,
        vendorId
      });
      await newItem.save();
      return res.status(200).json({
        message: 'Cart item added',
        cartItem: newItem
      });
    }
  } catch (error) {
    console.error('Error adding to cart:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
});
app.get('/api/cart/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    // Find all cart items belonging to this user
    const cartItems = await Cart.find({ userId });

    if (!cartItems.length) {
      return res.status(404).json({ message: 'No cart items found' });
    }

    // Get vendorId from the first item (assuming all items are from the same vendor)
    const vendorId = cartItems[0]?.vendorId || null;

    return res.status(200).json({
      cartItems,
      vendorId,
    });
  } catch (error) {
    console.error('Error fetching cart:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
});
app.put('/api/cart/update', async (req, res) => {
  try {
    const { userId, productId, quantity } = req.body;
    if (!userId || !productId || typeof quantity !== 'number') {
      return res.status(400).json({ message: 'Missing or invalid required fields' });
    }

    if (quantity < 1) {
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    }

    const cartItem = await Cart.findOne({ userId, productId });
    if (!cartItem) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    cartItem.quantity = quantity;
    await cartItem.save();

    return res.status(200).json({ message: 'Quantity updated', cartItem });
  } catch (error) {
    console.error('Error updating cart quantity:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
});
app.delete('/api/cart/remove', async (req, res) => {
  try {
    const { userId, productId } = req.body;
    if (!userId || !productId) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const deleted = await Cart.findOneAndDelete({ userId, productId });
    if (!deleted) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    return res.status(200).json({ message: 'Item removed' });
  } catch (error) {
    console.error('Error removing item from cart:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
});
app.get('/api/product/featured', async (req, res) => {
  try {
    const featuredProducts = await Product.find({ isFeatured: true }).limit(8);
    res.json(featuredProducts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});
app.post("/api/wishlist/add", async (req, res) => {
  try {
    const { userId, productId, vendorId, productDetails } = req.body;

    if (!userId || !productId) {
      return res.status(400).json({ message: "userId and productId are required" });
    }

    // Prevent duplicates
    const exists = await Wishlist.findOne({ userId, productId });
    if (exists) {
      return res.status(200).json({ message: "Already in wishlist" });
    }

    const wishlistItem = new Wishlist({
      userId,
      productId,
      vendorId,
      productDetails,
    });

    await wishlistItem.save();
    res.status(200).json({ message: "Added to wishlist", wishlistItem });
  } catch (error) {
    console.error("Wishlist Add Error:", error);
    res.status(500).json({ message: "Failed to add to wishlist" });
  }
});
app.delete("/api/wishlist/:userId/:productId", async (req, res) => {
  try {
    const { userId, productId } = req.params;

    // Delete a single wishlist entry for this user and product
    const deletedItem = await Wishlist.findOneAndDelete({
      userId,
      productId
    });

    if (!deletedItem) {
      return res.status(404).json({ message: "Wishlist item not found" });
    }

    res.status(200).json({ message: "Item removed from wishlist" });
  } catch (error) {
    console.error("Error removing wishlist item:", error);
    res.status(500).json({ message: "Server error" });
  }
});
app.get("/api/wishlist/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    // Find all wishlist items for the given user
    const wishlistItems = await Wishlist.find({ userId }).populate("productId");

    res.status(200).json(wishlistItems);
  } catch (error) {
    console.error("Error fetching wishlist:", error);
    res.status(500).json({ message: "Server error" });
  }
});
app.get('/api/user/profile/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const user = await User.findById(userId).select('-password'); // exclude password field
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});
app.get('/api/vender/dashboard', async (req, res) => {
  try {
    const { vendorId } = req.query;

    // Build product query filter
    const productFilter = vendorId ? { vendorId } : {};
    const orderProductFilter = vendorId
      ? { 'products.vendorId': vendorId }
      : {};

    // Total products for vendor
    const totalProducts = await Product.countDocuments(productFilter);

    // Total orders containing vendor's products
    const totalOrders = await Order.countDocuments(orderProductFilter);

    // Total earnings: sum of amountPaid from orders for vendor's products
    // Need to sum only amounts related to vendor's products
    // Simplified: sum all orders where products contain vendorId
    // and sum paymentInfo.amountPaid (you can improve precision if needed)

    // Fetch all orders with vendor's products
    const orders = await Order.find(orderProductFilter);

    // Calculate total earnings by summing amountPaid proportionally
    let totalEarnings = 0;
    let thisWeekEarnings = 0;

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    orders.forEach(order => {
      // Filter only products for this vendor in the order
      const vendorProducts = order.products.filter(p => p.vendorId === vendorId);

      // Calculate vendor product total price in order
      const vendorProductTotal = vendorProducts.reduce(
        (sum, p) => sum + (p.price * p.quantity),
        0
      );

      // Calculate total price of all products in order
      const orderTotal = order.products.reduce(
        (sum, p) => sum + (p.price * p.quantity),
        0
      );

      // Calculate vendor's share of payment
      if (orderTotal > 0) {
        const vendorShare = (vendorProductTotal / orderTotal) * order.paymentInfo.amountPaid;
        totalEarnings += vendorShare;

        if (order.createdAt >= oneWeekAgo) {
          thisWeekEarnings += vendorShare;
        }
      }
    });

    res.json({
      totalProducts,
      totalOrders,
      totalEarnings: totalEarnings.toFixed(2),
      thisWeek: thisWeekEarnings.toFixed(2),
    });
  } catch (error) {
    console.error('Error in dashboard endpoint:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
app.get("/api/dashboard/admin", async (req, res) => {
  try {
    const totalVendors = await Vendor.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalRevenue = await Order.aggregate([
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);

    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select("id customer vendor amount status");

    const topVendors = await Order.aggregate([
      { $group: { _id: "$vendor", totalSales: { $sum: "$amount" } } },
      { $sort: { totalSales: -1 } },
      { $limit: 3 }
    ]);

    const topProducts = await Order.aggregate([
      { $unwind: "$products" },
      { $group: { _id: "$products.name", orders: { $sum: 1 } } },
      { $sort: { orders: -1 } },
      { $limit: 3 }
    ]);

    res.json({
      stats: {
        totalVendors,
        totalProducts,
        totalOrders,
        totalRevenue: totalRevenue[0]?.total || 0,
      },
      recentOrders,
      topVendors: topVendors.map(v => ({
        name: v._id,
        totalSales: v.totalSales
      })),
      topProducts: topProducts.map(p => ({
        name: p._id,
        orders: p.orders
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching dashboard data" });
  }
});
app.get("/api/address/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const addresses = await Address.find({ userId });
    return res.json({ success: true, addresses });
  } catch (err) {
    console.error("Error fetching addresses:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});
app.post("/api/address/save", async (req, res) => {
  try {
    const { userId, fullName, email, phone, address, city, state, zip, country } = req.body;

    if (!userId || !fullName || !email || !phone || !address || !city || !state || !zip) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const newAddress = new Address({
      userId,
      fullName,
      email,
      phone,
      address,
      city,
      state,
      zip,
      country: country || "United States",
    });

    const savedAddress = await newAddress.save();
    return res.json({ success: true, address: savedAddress });
  } catch (err) {
    console.error("Error saving address:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});
app.get('/api/products', async (req, res) => {
  try {
    const { vendorId } = req.query;
    let products;

    if (vendorId) {
      products = await Product.find({ vendorId }); // filter vendor products
    } else {
      products = await Product.find(); // get all products (for admin)
    }

    res.json({ products });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/shipping/:userId", async (req, res) => {
  try {
    const addresses = await ShippingAddress.find({ userId: req.params.userId });
    res.json(addresses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/vendors/:id/products/count", async (req, res) => {
  try {
    const vendorId = req.params.id;

    // Count how many products have this vendorId
    const totalProducts = await Product.countDocuments({ vendorId });

    res.json({ vendorId, totalProducts });
  } catch (error) {
    console.error("Error fetching total products:", error);
    res.status(500).json({ error: "Server error" });
  }
});
app.get("/api/product/:vendorId", async (req, res) => {
  try {
    const { vendorId } = req.params;

    if (!vendorId) {
      return res.status(400).json({ message: "Vendor ID is required" });
    }

    const products = await Product.find({ vendorId });
    res.json({ products });
  } catch (error) {
    console.error("Fetch Products Error:", error);
    res.status(500).json({ message: "Server error" });
  }
});
app.patch('/api/products/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['active', 'draft'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { status },
     
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get('/api/offer/products', async (req, res) => {
  try {
    const offers = await OfferProduct.find();
    res.json(offers);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});
app.post('/api/assign-offers', async (req, res) => {
  const { originalProductId, offerProductIds } = req.body;

  if (!originalProductId || !offerProductIds || !Array.isArray(offerProductIds)) {
    return res.status(400).json({ message: 'Invalid request data' });
  }

  try {
    const product = await Product.findById(originalProductId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Merge new offers + remove duplicates
    product.offers = [...new Set([...product.offers, ...offerProductIds])];

    // Optionally set status
    product.status = 'assigned';

    const updatedProduct = await product.save();

    res.json({
      message: 'Offers assigned successfully',
      product: updatedProduct
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.post('/api/offer-products', upload.single('image'), async (req, res) => {
  try {
    const { 
      name, 
      price, 
      description, 
      discountPercentage, 
      validity, 
      category,
      terms
    } = req.body;

    const imagePath = req.file ? `/uploads/${req.file.filename}` : '';

    const offerProduct = new OfferProduct({
      name,
      price,
      image: imagePath,
      description,
      discountPercentage,
      validity: validity ? new Date(validity) : null,
      category,
      terms
    });

    const newOfferProduct = await offerProduct.save();
    res.status(201).json(newOfferProduct);

  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
app.get('/api/products/:id/offers', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('offers');
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    // Filter only active offers
    const activeOffers = product.offers.filter(offer => 
      offer.isActive && (!offer.validity || new Date(offer.validity) > new Date())
    );
    
    res.json(activeOffers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
app.get('/api/referral/code/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const referral = await Referral.findOne({ userId });
    if (!referral) {
      return res.status(404).json({ message: 'Referral entry not found' });
    }

    res.json({ referralCode: referral.referralCode });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});
app.get('/api/referral/stats/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const referral = await Referral.findOne({ userId });
    if (!referral) {
      return res.status(404).json({ message: 'Referral entry not found' });
    }

    // Ensure default values if not present
    const stats = {
      totalReferrals: referral.totalReferrals || 0,
      successfulReferrals: referral.successfulReferrals || 0,
      pendingReferrals: referral.pendingReferrals || 0,
      earnedCredits: referral.earnedCredits || 0,
      walletBalance: referral.walletBalance || 0 // if wallet is tracked here
    };

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});
app.get('/api/referral/history/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) return res.status(400).json({ message: 'User ID is required' });

    const referral = await Referral.findOne({ userId });
    if (!referral) {
      return res.status(404).json({ message: 'Referral entry not found' });
    }

    // Ensure history is an array
    const history = Array.isArray(referral.history) ? referral.history : [];

    res.json({ history });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});
let otpStore = {};  

function generateOtp() {
  return Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit OTP
}

app.post('/api/send-otp', (req, res) => {
  const { phone } = req.body;
  if (!phone) {
    return res.status(400).json({ message: 'Phone number is required' });
  }

  const otp = generateOtp();
  otpStore[phone] = otp;
  console.log(`OTP for ${phone}: ${otp}`);

  // Here you can integrate Twilio to actually send the OTP
  res.json({ message: 'OTP sent successfully' });
});

app.post('/api/verify-otp', (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp) {
    return res.status(400).json({ message: 'Phone and OTP are required' });
  }

  if (otpStore[phone] && otpStore[phone] === otp) {
    delete otpStore[phone];
    // Create or return user account logic here
    return res.json({ message: 'OTP verified successfully' });
  }

  return res.status(400).json({ message: 'Invalid OTP' });
});
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});