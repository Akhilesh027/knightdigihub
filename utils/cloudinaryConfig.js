// utils/cloudinaryConfig.js
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
  cloud_name: "dd15phlex",
  api_key: "461722266191172",
  api_secret: "fg8JbW-HKC4sKjJ37tTHMVdFaGc",
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "products",
    allowed_formats: ['jpg', 'jpeg', 'png','webp'],
  }
});

module.exports = { storage };
