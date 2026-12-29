const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { askSchema } = require('./chat.schema');
const chatService = require('./chat.service');

const router = express.Router();

router.use(authenticate);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const messages = await chatService.getUserHistory(req.user.id);
    res.json({ success: true, data: messages });
  })
);

router.post(
  '/ask',
  validate(askSchema),
  asyncHandler(async (req, res) => {
    const entry = await chatService.askQuestion(req.user.id, req.body.question);
    res.status(201).json({ success: true, data: entry });
  })
);

router.delete(
  '/history',
  asyncHandler(async (req, res) => {
    const result = await chatService.clearUserHistory(req.user.id);
    res.json({ success: true, data: result });
  })
);

module.exports = router;
