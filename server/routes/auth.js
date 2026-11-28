const express = require('express');
const router = express.Router();
const upload = require('../controllers/upload');
const { register, login } = require('../controllers/auth');

// Avatar is optional; multer errors (bad type / too big) are returned as JSON
const uploadAvatar = (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    next();
  });
};

router.post('/register', uploadAvatar, register);
router.post('/login', login);

module.exports = router;
