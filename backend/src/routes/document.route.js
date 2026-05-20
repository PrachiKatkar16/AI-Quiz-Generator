const express = require('express');
const multer = require('multer');
const documentController = require('../controllers/document.controller');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

router.post('/documents', upload.array('documents', 5), documentController.generateMcqFromDocuments);

module.exports = router;
